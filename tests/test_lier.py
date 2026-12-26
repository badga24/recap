import pytest
from conftest import png

from recap.communs.contrat import ReponseRefusee
from recap.domaines.analyse import lier

KARIM, LEA = 1, 2
TEXTE = "Karim devait garder les clés. Léa a dit : « elles sont au frais »."


@pytest.fixture
def base(client, bdd):
    """Une photo avec deux visages, et une anecdote ; une session en cours."""
    for prenom in ("Karim", "Léa"):
        client.post("/api/evenements/1/participants", json={"prenom": prenom})
    client.post("/api/evenements/1/fichiers?nom=a.png", content=png(taille=(400, 300)))
    client.post("/api/evenements/1/anecdotes", json={"texte": TEXTE, "personnes": [KARIM]})
    bdd.execute("INSERT INTO session(id, type, moteur_id) VALUES (1, 'lier', 1)")
    bdd.executemany("INSERT INTO apparition(extrait_id, personne_id, x, y, largeur, hauteur) VALUES (1, ?, ?, 0.3, 0.1, 0.2)",
                    [(KARIM, 0.2), (None, 0.6)])
    return bdd


def demander(base, tmp_path, extrait, familles, session=1):
    if session:
        base.execute("INSERT INTO tache(id, session_id, extrait_id, famille_id, etat) VALUES (7, 1, ?, ?, 'en_cours')", (extrait, familles[0]))
    return lier.preparer(base, tmp_path, extrait, familles, 7, session)


def reponse(*liens, tache=7):
    return {"contrat": "lier/1", "tache": tache, "liens": list(liens)}


def test_demande_d_une_image(base, tmp_path):
    d = demander(base, tmp_path, 1, ["activites", "relations"])
    assert [p["id"] for p in d.json["personnes"]] == ["v1", "v2"] and d.json["personnes"][0]["cadre"]["x"] == 0.2
    assert {"id": "mange", "libelle": "mange", "concerne": "personne", "precision": "texte"} in d.json["liens_possibles"]
    assert d.image_annotee()[:3] == b"\xff\xd8\xff" and "Karim" not in str(d.json)


def test_demande_d_un_texte_sans_aucun_nom(base, tmp_path):
    apercu = demander(base, tmp_path, 2, ["textes"], session=None)
    assert base.execute("SELECT COUNT(*) FROM apparition WHERE extrait_id = 2").fetchone()[0] == 0
    d = demander(base, tmp_path, 2, ["textes"])
    assert d.json == apercu.json
    assert d.json["extrait"]["texte"] == "{p1} devait garder les clés. {p2} a dit : « elles sont au frais »."
    assert d.json["personnes"] == [{"id": "p1"}, {"id": "p2"}]
    assert "est_cite" not in {t["id"] for t in d.json["liens_possibles"]}


def test_image_sans_visage(base, tmp_path):
    base.execute("DELETE FROM apparition")
    assert demander(base, tmp_path, 1, ["activites"], None).vide
    assert not demander(base, tmp_path, 1, ["activites", "scene"], None).vide


def test_enregistrer(base, tmp_path):
    d = demander(base, tmp_path, 1, ["activites", "relations"])
    ok, refus = lier.verifier(base, d, reponse(
        {"lien": "mange", "personne": "v1", "autre": None, "texte": " une  pomme ", "confiance": 0.8},
        {"lien": "mange", "personne": "v1", "texte": "une pomme", "confiance": 0.8},
        {"lien": "parle_avec", "personne": "v1", "autre": "v2"}, {"lien": "est_heureux", "personne": "v1"}))
    assert len(refus) == 1 and "hors de la liste" in refus[0]
    assert lier.enregistrer(base, 1, [7], d, ok, refus)
    lignes = {tuple(x) for x in base.execute("SELECT type_lien_id, apparition_id, autre_apparition_id, texte FROM lien")}
    assert lignes == {("mange", 1, None, "une pomme"), ("parle_avec", 1, 2, None), ("parle_avec", 2, 1, None)}
    assert tuple(base.execute("SELECT etat, erreur IS NULL FROM tache").fetchone()) == ("terminee", 0)
    assert not lier.enregistrer(base, 1, [7], d, ok, [])  # trop tard : déjà rendue


def test_les_noms_reviennent_dans_la_base(base, tmp_path):
    d = demander(base, tmp_path, 2, ["textes"])
    ok, _ = lier.verifier(base, d, reponse({"lien": "a_fait", "personne": "p2", "texte": "a retrouvé les clés de {p1}"},
                                           {"lien": "a_dit", "personne": "p2", "texte": "elles sont au frais"}))
    lier.enregistrer(base, 1, [7], d, ok, [])
    assert ("a retrouvé les clés de Karim",) in {tuple(x) for x in base.execute("SELECT texte FROM lien")}
    assert base.execute("SELECT COUNT(*) FROM lien WHERE type_lien_id = 'est_cite'").fetchone()[0] == 2


@pytest.mark.parametrize("lien, raison", [
    ({"lien": "mange", "personne": "v7", "texte": "x"}, "personne inconnue"), ({"lien": "trinque_avec", "personne": "v1"}, "« autre » manque"),
    ({"lien": "trinque_avec", "personne": "v1", "autre": "v1"}, "elle-même"), ({"lien": "danse", "personne": "v1", "texte": "x"}, "en trop"),
    ({"lien": "danse"}, "« personne » manque"), ({"lien": "mange", "personne": "v1", "texte": "x" * 81}, "trop long"),
    ({"lien": "danse", "personne": "v1", "avis": "drôle"}, "champ inconnu"), ("danse", "pas un objet")])
def test_lien_refuse_seul(base, tmp_path, lien, raison):
    d = demander(base, tmp_path, 1, ["activites", "relations"])
    bons = [{"lien": "danse", "personne": "v1"}, {"lien": "parle", "personne": "v2"}]
    ok, [refus] = lier.verifier(base, d, reponse(*bons, lien))
    assert ok == bons and raison in refus


def test_deux_liens_de_la_meme_serie(base, tmp_path):
    d = demander(base, tmp_path, 1, ["expressions"])
    ok, refus = lier.verifier(base, d, reponse(
        {"lien": "sourit", "personne": "v1"}, {"lien": "rit", "personne": "v1"}, {"lien": "rit", "personne": "v2"},
        {"lien": "est_flou", "personne": "v2"}))
    assert [li["personne"] for li in ok] == ["v2", "v2"] and len(refus) == 2


def test_citation_inexacte(base, tmp_path):
    d = demander(base, tmp_path, 2, ["textes"])
    with pytest.raises(ReponseRefusee, match="mot pour mot"):
        lier.verifier(base, d, reponse({"lien": "a_dit", "personne": "p2", "texte": "elles sont au frigo"}))


@pytest.mark.parametrize("r", [[], {"contrat": "lier/2", "tache": 7, "liens": []}, reponse(tache=8), {"contrat": "lier/1", "tache": 7}])
def test_reponse_entiere_refusee(base, tmp_path, r):
    with pytest.raises(ReponseRefusee):
        lier.verifier(base, demander(base, tmp_path, 1, ["activites"]), r)
