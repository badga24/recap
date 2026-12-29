"""Les liens ajoutés par le créateur, de sa règle jusqu'à l'histoire."""
import pytest
from conftest import KARIM, png, raconter
from test_sessions import CLAUDE, VISAGES, FauxVisages, analyse, lancer, modele, photos  # noqa: F401

from recap import moteurs
from recap.domaines.recaps import calculs
from recap.socle import base

FICHE = {"libelle": "porte un déguisement", "regle": "Un costume complet, comme celui de Karim. Une casquette ne compte pas. Précise lequel."}


def ajouter(client, **reste):
    r = client.post("/api/liens-sur-mesure", json=FICHE | reste)
    assert r.status_code == 201, r.json()
    return r.json()["id"]


def deguise(appel):
    return {"contrat": "lier/1", "tache": appel.demande["tache"], "liens": [
        {"lien": t["id"], "personne": p["id"], "texte": "un pirate"}
        for t in appel.demande["liens_possibles"] if "regle" in t for p in appel.demande["personnes"]]}


def nommer(client):
    karim = client.post("/api/evenements/1/participants", json={"prenom": "Karim"}).json()["id"]
    client.put(f"/api/visages/{client.get('/api/evenements/1/visages').json()[0]['id']}/nom", json={"personne_id": karim})


def test_il_reste_apres_un_redemarrage(client, tmp_path):
    id_ = ajouter(client)
    base.preparer(tmp_path / "recap.db")
    [lu] = client.get("/api/liens-sur-mesure").json()
    assert lu == {"id": id_, **FICHE, "source": "image", "concerne": "personne", "confiance": False, "servi": False, "groupe": None, "remplace": None}
    [groupe] = [f for f in client.get("/api/familles").json() if f["id"] == "sur_mesure_image"]
    assert groupe["nom"] == "Sur mesure" and [t["id"] for t in groupe["types"]] == [id_]


@pytest.mark.parametrize("change", [{"libelle": "Sourit"}, {"libelle": " "}, {"regle": ""}])
def test_fiche_refusee(client, change):
    assert client.post("/api/liens-sur-mesure", json=FICHE | change).status_code == 422


def test_un_nom_deja_pris_dit_par_qui(client):
    id_ = ajouter(client)
    refus = lambda nom: client.post("/api/liens-sur-mesure", json=FICHE | {"libelle": nom}).json()["detail"]
    assert refus("Danse").startswith("L'app repère déjà « danse »")
    assert refus("Porte un déguisement").startswith("Tu as déjà une demande « porte un déguisement »")
    assert client.put(f"/api/liens-sur-mesure/{id_}", json=FICHE).status_code == 204  # le sien ne gêne pas
    client.put("/api/langue", json={"langue": "en"})
    assert refus("danse") == "The app already spots “dances”. Change it in the list, or choose another name."


def test_seul_le_nouveau_est_cherche_sur_des_photos_deja_vues(client, photos, modele):  # noqa: F811
    lancer(client, ["activites"])
    nommer(client)
    id_ = ajouter(client)
    assert analyse(client)[0][id_] == (0, 4) and analyse(client)[0]["activites"] == (4, 4)
    modele.appels.clear()
    modele._repondre = deguise
    lancer(client, [id_])
    assert analyse(client)[0][id_] == (4, 4) and len(modele.appels) == 4
    [possible] = modele.appels[0].demande["liens_possibles"]
    assert possible["regle"].startswith("Un costume complet, comme celui de {p") and "Karim" not in modele.appels[0].texte
    file = client.get("/api/evenements/1/relecture").json()
    assert [(li["type"], li["libelle"], li["texte"]) for li in file if li["type"] != "danse"] == [(id_, "porte un déguisement", "un pirate")] * 4


def test_avec_les_autres_en_une_seule_demande(client, photos, modele):  # noqa: F811
    id_ = ajouter(client)
    modele._repondre = deguise
    lancer(client, ["activites", id_])
    assert len(modele.appels) == 4


def test_un_modele_specialise_ne_sait_pas_le_chercher(client, photos, modele):  # noqa: F811
    id_, lu = ajouter(client), ajouter(client, libelle="se vante", source="texte")
    travaux = {m["id"]: m["travaux"] for m in client.get("/api/moteurs").json()}
    assert {id_, lu} <= set(travaux[CLAUDE]) and not {id_, lu} & set(travaux[VISAGES])
    assert client.post("/api/evenements/1/analyses", json={"familles": [id_], "moteur_id": VISAGES}).status_code == 409


def test_changer_la_regle_fait_chercher_de_nouveau(client, photos, modele):  # noqa: F811
    id_ = ajouter(client)
    modele._repondre = deguise
    lancer(client, [id_])
    nommer(client)
    oui, non, *_ = client.get("/api/evenements/1/relecture").json()
    client.put(f"/api/liens/{oui['id']}/confirme")
    client.delete(f"/api/liens/{non['id']}")
    adresse = f"/api/liens-sur-mesure/{id_}"
    assert client.put(adresse, json=FICHE | {"concerne": "extrait"}).status_code == 422  # il a déjà servi
    assert client.put(adresse, json=FICHE | {"libelle": "est déguisé"}).status_code == 204
    assert analyse(client)[0][id_] == (4, 4)
    assert client.put(adresse, json=FICHE | {"regle": "Un chapeau suffit."}).status_code == 204
    assert analyse(client)[0][id_] == (0, 4) and client.get("/api/evenements/1/relecture").json() == []
    lancer(client, [id_])
    assert len(client.get("/api/evenements/1/relecture").json()) == 2  # ni le confirmé, ni le refusé


def test_supprimer(client, photos, modele, bdd):  # noqa: F811
    id_ = ajouter(client, confiance=True)
    modele._repondre = deguise
    lancer(client, [id_])
    assert bdd.execute("SELECT COUNT(*) FROM lien_retenu WHERE type_lien_id = ?", (id_,)).fetchone()[0] == 8
    assert client.delete(f"/api/liens-sur-mesure/{id_}").status_code == 204
    assert bdd.execute("SELECT COUNT(*) FROM lien_retenu WHERE type_lien_id = ?", (id_,)).fetchone()[0] == 0
    assert id_ not in analyse(client)[0] and client.get("/api/liens-sur-mesure").json() == []
    assert client.post("/api/evenements/1/analyses", json={"familles": [id_], "moteur_id": CLAUDE}).status_code == 409
    assert client.delete(f"/api/liens-sur-mesure/{id_}").status_code == 404
    assert ajouter(client) != id_  # le nom est libre, le numéro ne resert pas


def test_supprime_pendant_que_le_modele_repond(client, photos, modele, bdd):  # noqa: F811
    id_ = ajouter(client, confiance=True)

    def repondre(appel):
        client.delete(f"/api/liens-sur-mesure/{id_}")
        return deguise(appel)
    modele._repondre = repondre
    lancer(client, [id_])
    assert bdd.execute("SELECT COUNT(*) FROM lien WHERE type_lien_id = ? AND retire = 0", (id_,)).fetchone()[0] == 0


def test_l_histoire_recoit_son_sens(client, conteur, recap, bdd):
    """Karim le porte sur les 6 premières photos, et on a regardé les 12 à la main depuis."""
    id_ = ajouter(client)
    bdd.execute("UPDATE type_lien SET cree_le = '2020-01-01 00:00:00' WHERE id = ?", (id_,))
    for n in range(6):
        assert client.post(f"/api/extraits/{n + 1}/liens", json={"type": id_, "personne": KARIM}).status_code == 201
    assert raconter(client, recap).status_code == 201
    d = conteur.appels[-1].demande
    [sens] = d["liens_sur_mesure"]
    assert sens["id"] == id_ and sens["sens"] == "porte un déguisement" and "Karim" not in conteur.appels[-1].texte
    [k] = [k for k in d["constats"] if k["lien"] == id_ or k.get("contexte", {}).get("lien") == id_][:1]
    assert (k["dans"]["total"], k["hors"]["total"]) == (6, 6)


def test_une_photo_relevee_avant_lui_ne_compte_pas(client, conteur, recap, bdd):
    id_ = ajouter(client)
    bdd.execute("UPDATE lien SET cree_le = '2020-01-01 00:00:00'")
    for n in range(6):
        client.post(f"/api/extraits/{n + 1}/liens", json={"type": id_, "personne": KARIM})
    raconter(client, recap)
    constats = conteur.appels[-1].demande["constats"]
    totaux = [k["dans"] for k in constats if k["lien"] == id_ and k["type"] == "habitude"]
    assert totaux == [{"oui": 6, "total": 6}]  # et non 6 sur 12


def test_sans_lien_sur_mesure_rien_ne_change(client, conteur, recap):
    raconter(client, recap)
    assert "liens_sur_mesure" not in conteur.appels[-1].demande


def test_la_regle_dit_quoi_preciser(client, photos, modele, bdd):  # noqa: F811
    """Quoi, avec qui, les deux ou rien : l'app accepte ce que la règle a demandé, et compte tout ensemble."""
    lancer(client, ["visages"], VISAGES)
    ids = [client.post("/api/evenements/1/participants", json={"prenom": x}).json()["id"] for x in ("Karim", "Léa")]
    for g, qui in zip(client.get("/api/evenements/1/visages").json(), ids, strict=True):
        client.put(f"/api/visages/{g['id']}/nom", json={"personne_id": qui})
    id_ = ajouter(client, libelle="danse la valse", regle="Une vraie valse. Précise avec qui, et sur quoi.", confiance=True)
    details = [{}, {"autre": "v2"}, {"texte": "la table"}, {"autre": "v2", "texte": "la table"}]
    modele._repondre = lambda appel: {"contrat": "lier/1", "tache": appel.demande["tache"], "liens": [{"lien": id_, "personne": "v1", **details.pop()}]}
    lancer(client, [id_])
    assert [x["precision"] for x in modele.appels[0].demande["liens_possibles"]] == ["libre"]
    lus = [li for n in range(1, 5) for li in client.get(f"/api/extraits/{n}").json()["liens"] if li["type"] == id_]
    assert sorted((li["autre"] is not None, li["texte"] or "") for li in lus) == [(False, ""), (False, "la table"), (True, ""), (True, "la table")]
    m = calculs.Matiere(bdd, [1])
    oui = lambda *cle: len(m.suivis[ids[0]][calculs.Cle(id_, *cle)].oui)
    assert (oui(), oui(ids[1]), oui(None, "la table")) == (4, 2, 2)  # le total ne dépend pas du détail


# ---- D'une conversation à une fiche ----

PROPOSEE = {"contrat": "decrire_lien/1", "regle": "Un costume complet, comme celui de {p1}.", "source": "image", "concerne": "personne",
            "libelle": "porte un déguisement", "reponse": "Les casquettes ne comptent pas, comme pour {p1}. Ça te va ?"}
PHRASE = "Qui porte un déguisement, et lequel ? Comme Karim."


def proposer(client, *messages, moteur=CLAUDE, **reste):
    echange = [{"de": "ia" if n % 2 else "createur", "texte": m} for n, m in enumerate(messages or [PHRASE])]
    return client.post("/api/liens-sur-mesure/proposition", json={"echange": echange, "moteur_id": moteur, **reste})


def test_une_phrase_devient_une_fiche(client, modele):  # noqa: F811
    client.post("/api/evenements/1/participants", json={"prenom": "Karim"})
    modele._repondre = lambda appel: PROPOSEE
    fiche = proposer(client).json()
    assert fiche.pop("reponse") == "Les casquettes ne comptent pas, comme pour Karim. Ça te va ?"
    assert fiche == {"libelle": "porte un déguisement", "regle": "Un costume complet, comme celui de Karim.", "source": "image",
                     "concerne": "personne"}
    assert modele.appels[0].demande == {"contrat": "decrire_lien/1", "echange": [{"de": "createur", "texte": "Qui porte un déguisement, et lequel ? Comme {p1}."}]}
    assert client.get("/api/liens-sur-mesure").json() == []  # rien n'est enregistré avant sa relecture
    assert client.post("/api/liens-sur-mesure", json=fiche).status_code == 201


def test_la_conversation_continue_a_partir_de_sa_fiche(client, modele):  # noqa: F811
    client.post("/api/evenements/1/participants", json={"prenom": "Karim"})
    modele._repondre = lambda appel: PROPOSEE | {"source": "texte"}
    rendue = proposer(client, PHRASE, "Ça te va ?", "Compte aussi le chapeau de Karim", fiche=FICHE, fige=True).json()
    d = modele.appels[0].demande
    assert [m["de"] for m in d["echange"]] == ["createur", "ia", "createur"] and d["echange"][2]["texte"].endswith("de {p1}")
    assert "{p1}" in d["fiche"]["regle"] and d["verrouilles"] == ["source", "concerne"] and "Karim" not in modele.appels[0].texte
    assert rendue["source"] == "image"  # elle a déjà servi : l'IA ne peut pas les changer


def test_une_fiche_mal_remplie_est_redemandee(client, modele):  # noqa: F811
    mauvaises = [PROPOSEE | {"libelle": "x" * 61}, PROPOSEE | {"concerne": "tous"}, PROPOSEE]
    modele._repondre = lambda appel: mauvaises.pop(0)
    assert proposer(client).status_code == 409 and "Ta réponse précédente a été refusée" in modele.appels[1].texte
    assert proposer(client).status_code == 200
    assert proposer(client, moteur=VISAGES).status_code == 409 and proposer(client, " ").status_code == 422


def test_la_meme_ia_est_proposee_la_fois_suivante(client, modele):  # noqa: F811
    pour = lambda: [m["id"] for m in client.get("/api/moteurs").json() if "decrire_lien" in m["defaut_pour"]]
    modele._repondre = lambda appel: PROPOSEE
    assert pour() == []
    proposer(client)
    assert pour() == [CLAUDE]


# ---- Le test, à part des événements ----

def essayer(client, *liens, moteur=CLAUDE, contenu=None):
    return client.post("/api/liens-sur-mesure/essai-photo", params={"liens": liens, "moteur_id": moteur}, content=contenu or png((9, 9, 9), (200, 100)))


def test_tester_plusieurs_liens_sur_une_photo_sans_rien_garder(client, modele, bdd, tmp_path):  # noqa: F811
    a, b = ajouter(client), ajouter(client, libelle="montre un gâteau", concerne="extrait", regle="Un gâteau entier.")
    modele._repondre = lambda appel: deguise(appel) | {"liens": [{"lien": a, "personne": "v2", "texte": "un pirate"}, {"lien": b}]}
    etat = lambda: [bdd.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("lien", "tache", "apparition", "fichier", "extrait")]
    avant = etat()
    vu = essayer(client, a, b).json()
    assert vu["trouves"] == [{"lien": a, "personne": "v2", "autre": None, "texte": "un pirate"}, {"lien": b, "personne": None, "autre": None, "texte": None}]
    assert vu["visages"] == 2 and vu["image"].startswith("data:image/jpeg;base64,")
    assert len(modele.appels) == 1 and len(modele.appels[0].demande["liens_possibles"]) == 2  # une seule demande pour les deux
    assert etat() == avant and not list((tmp_path / "attente").iterdir())
    assert not client.get("/api/liens-sur-mesure").json()[0]["servi"]  # un test ne fige pas la fiche


def test_les_visages_ne_sont_cherches_que_s_il_en_faut(client, modele, monkeypatch):  # noqa: F811
    entier, qui = ajouter(client, concerne="extrait"), ajouter(client, libelle="danse la valse")
    modele._repondre = lambda appel: {"contrat": "lier/1", "tache": 1, "liens": []}
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (m["nom"] != "Visages", "À installer"))
    assert essayer(client, entier).json()["visages"] is None
    assert "Visages" in essayer(client, entier, qui).json()["detail"]


def test_une_photo_sans_visage_ne_part_pas(client, modele, monkeypatch):  # noqa: F811
    monkeypatch.setattr(FauxVisages, "chercher", lambda self, im: [])
    vu = essayer(client, ajouter(client)).json()
    assert (vu["visages"], vu["trouves"], modele.appels) == (0, [], []) and vu["image"]


def test_tester_dans_un_texte(client, modele):  # noqa: F811
    client.post("/api/evenements/1/participants", json={"prenom": "Karim"})
    id_ = ajouter(client, source="texte")
    modele._repondre = deguise
    essai = lambda texte: client.post("/api/liens-sur-mesure/essai-texte", json={"liens": [id_], "texte": texte, "moteur_id": CLAUDE}).json()
    assert essai("Karim est venu en pirate.") == {"personnes": 1, "trouves": [{"lien": id_, "personne": "Karim", "autre": None, "texte": "un pirate"}]}
    assert "Karim" not in modele.appels[0].texte
    assert essai("Il a plu.") == {"personnes": 0, "trouves": []} and len(modele.appels) == 1


def test_test_refuse(client, modele, tmp_path):  # noqa: F811
    photo, texte = ajouter(client), ajouter(client, libelle="raconte une blague", source="texte")
    modele._repondre = lambda appel: {"contrat": "autre"}
    assert essayer(client, photo).status_code == 409 and len(modele.appels) == 2  # redemandé une fois
    assert [essayer(client, x).status_code for x in (texte, "danse", "perso_99")] == [409] * 3
    assert essayer(client, photo, moteur=VISAGES).status_code == 409
    assert essayer(client, photo, contenu=b"pas une image").status_code == 415
    assert not list((tmp_path / "attente").iterdir())


def test_l_ia_du_test_est_proposee_la_fois_suivante(client, modele):  # noqa: F811
    id_ = ajouter(client, concerne="extrait")
    modele._repondre = lambda appel: {"contrat": "lier/1", "tache": 1, "liens": []}
    pour = lambda: [m["id"] for m in client.get("/api/moteurs").json() if "essayer_photos" in m["defaut_pour"]]
    assert pour() == []
    for _ in range(3):
        assert essayer(client, id_).status_code == 200
    assert pour() == [CLAUDE] and len(client.get("/api/sessions").json()) == 1
