import json
import re

import pytest
from conftest import ANNA, KARIM, histoire, png, raconter

from recap.communs.signalements import nombres, signaler
from recap.moteurs import ErreurMoteur

def versions(client, recap, personne=KARIM):
    return next(h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == personne)["versions"]


def test_demande_sans_aucun_nom(client, recap, conteur):
    assert raconter(client, recap, indications="Plus court pour Karim").status_code == 201
    [appel] = conteur.appels
    d = appel.demande
    assert not re.search("Karim|Anna|1.png", json.dumps(d, ensure_ascii=False)) and not appel.images
    assert d["cible"] == {"type": "personne", "id": "p1", "accord": "masculin"} and d["indications"] == "Plus court pour {p1}"
    assert d["a_respecter"] == ["À éviter : Le retard d'{p2}"]
    [k] = [k for k in d["constats"] if k["type"] in ("duo", "association") and k["lien"] == "sourit"]
    assert k["dans"] == {"oui": 6, "total": 6} and k["contexte"] == {"lien": "est_a_cote_de", "autre": "p2"}
    assert "{p1} sourit" in d["images"][0]["liens"] and "sourit" in d["liens_a_croiser"]
    assert d["textes"][0]["texte"].startswith("{p1} devait garder")


def test_histoire_gardee_avec_ses_sources(client, recap, conteur, bdd):
    raconter(client, recap)
    [v] = versions(client, recap)
    assert v["faite"] and v["choisie"] and v["modele"] == "conteur-1" and not v["a_revoir"]
    h = client.get(f"/api/histoires/{v['id']}").json()
    assert len(h["scenes"]) == 2 and h["scenes"][0]["images"]
    assert any(s.startswith("Karim sourit · 6 moments sur 6 quand : est à côté d'Anna, 0 sur 6 sinon") for s in h["scenes"][0]["sources"])
    lien = bdd.execute("SELECT lien_id FROM creation_lien ORDER BY 1").fetchone()[0]
    client.delete(f"/api/liens/{lien}")
    assert versions(client, recap)[0]["a_revoir"]


def test_le_groupe_vient_apres_et_s_appuie_sur_les_autres(client, recap, conteur, bdd):
    raconter(client, recap, (None, KARIM))
    assert [a.demande["cible"]["type"] for a in conteur.appels] == ["personne", "groupe"]
    assert conteur.appels[1].demande["histoires"][0]["personne"] == "p1"
    raconter(client, recap)
    assert not versions(client, recap, None)[0]["a_revoir"]
    client.put(f"/api/creations/{versions(client, recap)[0]['id']}/choisie")
    assert versions(client, recap, None)[0]["a_revoir"]  # l'histoire du groupe reposait sur l'autre version


def test_calcul_demande_par_un_modele_sans_outil(client, recap, conteur):
    demande = {"personne": "p1", "lien": "sourit", "autre": None, "contexte": {"lien": "est_a_cote_de", "autre": "p2"}}
    conteur.prevues = [lambda d: {"contrat": "raconter/1", "creation": d["creation"], "croiser": [demande, demande | {"personne": "p9"}], "titre": "", "scenes": []}]
    avant = None
    raconter(client, recap)
    d = conteur.appels[1].demande
    assert d["calculs_impossibles"] == ["p9 n'est sur aucune image."]
    assert d["constats"][-1]["hors"] == {"oui": 0, "total": 6} and versions(client, recap)[0]["faite"] and avant is None


@pytest.mark.parametrize("defaut, raison", [
    (dict(texte="Karim rit."), "utilise la variable"), (dict(texte="{p9} rit."), "{p9} n'existe pas"), (dict(texte="x" * 301), "300 au plus"),
    (dict(scenes=[]), "1 à 12 scènes"), (dict(creation=99), "creation"),
    (dict(scenes=[{"id": "s1", "role": "a", "texte": "Bien.", "sources": ["c99"], "images": ["e99"]}]), "c99 n'existe pas"),
    (dict(scenes=[{"id": "s1", "role": "a", "texte": "Bien.", "sources": [], "images": []}]), "au moins une source")])
def test_reponse_refusee_puis_corrigee(client, recap, conteur, defaut, raison):
    conteur.prevues = [lambda d: histoire(d, **defaut)]
    raconter(client, recap)
    assert len(conteur.appels) == 2 and raison in conteur.appels[1].texte
    assert versions(client, recap)[0]["faite"]


def test_echec_montre_puis_efface(client, recap, conteur):
    conteur.prevues = [lambda d: {}] * 3
    raconter(client, recap)
    [v] = versions(client, recap)
    assert not v["faite"] and "format" in v["echec"]
    raconter(client, recap)
    [v] = versions(client, recap)
    assert v["faite"]


def test_panne_puis_reprise(client, recap, conteur, monkeypatch):
    from recap.communs import sessions
    monkeypatch.setattr(sessions.threading.Event, "wait", lambda self, delai=None: self.is_set())
    conteur.prevues = [ErreurMoteur("Limite atteinte.")] * 20
    s = raconter(client, recap).json()["session"]
    conteur.prevues.clear()
    [resume] = client.get("/api/sessions?actives=true").json()
    assert (resume["etat"], resume["faites"], resume["total"], resume["recap_id"]) == ("pause", 0, 1, recap)
    assert raconter(client, recap).status_code == 409
    client.post(f"/api/sessions/{s}/reprendre")
    client.app.state.ouvriers.attendre(s, 20)
    assert versions(client, recap)[0]["faite"]


def test_refaire_une_scene(client, recap, conteur):
    raconter(client, recap)
    [v] = versions(client, recap)
    conteur.prevues = [lambda d: histoire(d, texte="Mieux pour {p1}.")]
    raconter(client, recap, depuis=v["id"], a_refaire=["s2"])
    assert conteur.appels[-1].demande["a_refaire"] == ["s2"]
    nouvelle = versions(client, recap)[0]
    assert nouvelle["version"] == 2 and not nouvelle["choisie"]
    assert [s["texte"] for s in client.get(f"/api/histoires/{nouvelle['id']}").json()["scenes"]] == ["Une histoire simple. Partie a.", "Mieux pour Karim. Partie b."]
    assert raconter(client, recap, depuis=v["id"], a_refaire=["s9"]).status_code == 409


def test_corriger_a_la_main(client, recap, conteur, bdd):
    raconter(client, recap)
    [v] = versions(client, recap)
    id_ = client.post(f"/api/histoires/{v['id']}/corrections", json={"titre": "Karim, gardien", "textes": {"s2": "Les clés d'Anna."}}).json()["id"]
    h = client.get(f"/api/histoires/{id_}").json()
    assert (h["titre"], [s["texte"] for s in h["scenes"]], h["choisie"]) == ("Karim, gardien", ["Les clés d'Anna."], True)
    assert "{p2}" in bdd.execute("SELECT contenu FROM creation WHERE id = ?", (id_,)).fetchone()[0]
    assert versions(client, recap)[0]["modele"] is None
    assert client.post(f"/api/histoires/{v['id']}/corrections", json={"titre": "x", "textes": {}}).status_code == 409


def test_chaque_version_dit_son_ton(client, recap, conteur):
    tons = client.get("/api/tons").json()
    mien = client.post("/api/tons", json={"nom": "Mamie", "contenu": "Une grand-mère raconte l'année."}).json()["id"]
    raconter(client, recap)
    raconter(client, recap, guide_id=mien)
    derniere = versions(client, recap)[0]["id"]
    for _ in range(2):  # corrigée à la main, puis encore : elle garde le ton d'origine
        derniere = client.post(f"/api/histoires/{derniere}/corrections", json={"titre": "Karim", "textes": {"s1": "Les clés."}}).json()["id"]
    assert [v["ton"] for v in versions(client, recap)] == ["Mamie", "Mamie", "Mamie", tons[0]["nom"]]
    client.delete(f"/api/guides/{mien}")
    client.post("/api/tons", json={"nom": "Papi", "contenu": "Un grand-père raconte l'année."})  # reprend le numéro libéré, pas les histoires
    assert [v["ton"] for v in versions(client, recap)] == [None, None, None, tons[0]["nom"]]


def test_pas_assez_de_matiere(client, recap):
    lea = client.post("/api/evenements/1/participants", json={"prenom": "Léa"}).json()["id"]
    r = raconter(client, recap, (KARIM, lea))
    assert r.status_code == 409 and "Léa" in r.json()["detail"]
    [h] = [h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == lea]
    assert not h["assez"] and h["matiere"] == 0


def test_un_evenement_devient_racontable(client):
    racontable = lambda: client.get("/api/evenements/1/racontable").json()["racontable"]
    anecdote = lambda texte: client.post("/api/evenements/1/anecdotes", json={"texte": texte, "personnes": []})
    client.post("/api/evenements/1/fichiers?nom=a.png", content=png())
    client.post("/api/evenements/1/participants", json={"prenom": "Karim"})
    assert not racontable()  # une photo et un nom ne racontent rien
    anecdote("Karim devait garder les clés.")
    assert not racontable()
    anecdote("Anna les a retrouvées dans le frigo.")
    assert racontable()


def test_racontable_et_le_recap_disent_la_meme_chose(client, recap):
    """La bannière de l'événement ne promet pas un récap que l'écran du récap refuserait."""
    client.post("/api/evenements", json={"nom": "Fête"})
    for evenement, attendu in ((1, True), (2, False)):
        id_ = client.post("/api/recaps", json={"titre": "Un seul", "evenements": [evenement]}).json()["id"]
        assert any(h["assez"] for h in client.get(f"/api/recaps/{id_}").json()["histoires"]) is attendu
        assert client.get(f"/api/evenements/{evenement}/racontable").json()["racontable"] is attendu


def test_les_recaps_d_un_evenement(client, recap):
    client.post("/api/evenements", json={"nom": "Fête"})
    annee = client.post("/api/recaps", json={"titre": "L'année", "evenements": [1, 2]}).json()["id"]
    de = lambda e: [r["id"] for r in client.get(f"/api/recaps?evenement={e}").json()]
    assert de(1) == [annee, recap] and de(2) == [annee] and de(9) == []
    assert client.get("/api/recaps?evenement=2").json()[0]["evenements"] == "Sortie, Fête"


def test_les_recaps_d_une_personne(client, recap, conteur):
    client.post("/api/evenements", json={"nom": "Fête"})
    fete = client.post("/api/recaps", json={"titre": "La fête", "evenements": [2]}).json()["id"]
    siens = lambda p: [r["id"] for r in client.get(f"/api/recaps?personne={p}").json()]
    assert siens(KARIM) == [recap] and siens(9) == []
    client.put(f"/api/evenements/2/participants/{KARIM}")
    assert siens(KARIM) == [fete, recap]
    raconter(client, recap)
    client.delete(f"/api/evenements/1/participants/{KARIM}")
    assert siens(KARIM) == [fete, recap]  # retiré de l'événement, il garde l'histoire déjà écrite


def test_un_recap_dit_ou_il_en_est(client, recap, conteur):
    lu = lambda: client.get("/api/recaps").json()[0]
    ouvert = lambda: client.get(f"/api/recaps/{recap}").json()["histoires"]
    assert (lu()["nb_evenements"], lu()["histoires_faites"], lu()["histoires"]) == (1, 0, len(ouvert())) == (1, 0, 3)
    raconter(client, recap)
    raconter(client, recap)  # une deuxième version ne compte pas deux fois
    assert (lu()["histoires_faites"], lu()["histoires"]) == (1, 3)
    client.delete(f"/api/evenements/1/participants/{KARIM}")
    assert (lu()["histoires_faites"], lu()["histoires"]) == (1, len(ouvert())) == (1, 3)  # son histoire reste


def deposer(client, evenement, n):
    return client.post(f"/api/evenements/{evenement}/fichiers?nom={n}.png", content=png((evenement * 10, n * 10, 0))).json()["id"]


def test_les_photos_d_un_recap(client):
    for nom, debut in (("Fête", "2026-06-01"), ("Repas", "2026-03-01")):
        client.post("/api/evenements", json={"nom": nom, "debut": debut})
    client.post("/api/recaps", json={"titre": "L'année", "evenements": [1, 2, 3]})
    lu = lambda: client.get("/api/recaps").json()[0]
    assert lu()["photos"] == [] and lu()["allure"] is None and lu()["evenements"] == "Repas, Fête, Sortie"
    fete = [deposer(client, 2, n) for n in range(9)]
    assert [p["id"] for p in lu()["photos"]] == [fete[i] for i in (0, 3, 5, 7)], "un seul événement : des moments éloignés"
    sortie = deposer(client, 1, 0)
    repas = [deposer(client, 3, n) for n in range(2)]
    # Une par événement, dans l'ordre des dates, avant d'en prendre une deuxième.
    assert [p["id"] for p in lu()["photos"]] == [repas[0], fete[0], sortie, repas[1]]
    [p, *_] = lu()["photos"]
    assert client.get(f"/api/fichiers/{p['id']}/vignette?v={p['marque']}").status_code == 200


def test_les_photos_que_raconte_une_histoire_passent_devant(client, bdd):
    client.post("/api/evenements", json={"nom": "Fête", "debut": "2026-01-01"})
    fete, sortie = deposer(client, 2, 0), [deposer(client, 1, n) for n in range(8)]
    client.post("/api/recaps", json={"titre": "L'année", "evenements": [1, 2]})
    photos = lambda: [p["id"] for p in client.get("/api/recaps").json()[0]["photos"]]
    assert photos()[0] == fete
    extrait = bdd.execute("SELECT id FROM extrait WHERE fichier_id = ?", (sortie[4],)).fetchone()["id"]
    bdd.execute("INSERT INTO creation(recap_id, type, version, contenu, choisie) VALUES (1, 'histoire', 1, ?, 1)", (json.dumps({"images_citees": [f"e{extrait}", "e999"]}),))
    bdd.commit()
    assert photos()[:3] == [sortie[4], fete, sortie[0]] and len(set(photos())) == 4


def test_recap_modifie_puis_supprime(client, recap):
    assert client.put(f"/api/recaps/{recap}", json={"titre": "Bilan", "evenements": [1]}).status_code == 204
    [lu] = client.get("/api/recaps").json()
    assert (lu["id"], lu["titre"], lu["evenements"]) == (recap, "Bilan", "Sortie")
    a_taire = lambda: client.get(f"/api/recaps/{recap}").json()["a_taire"]
    assert a_taire() == ["Le retard d'Anna"]  # pas mentionné : pas touché
    client.put(f"/api/recaps/{recap}", json={"titre": "Bilan", "evenements": [1], "a_taire": ["Les clés", " Le frigo "]})
    assert a_taire() == ["Les clés", "Le frigo"]
    assert client.post("/api/recaps", json={"titre": "x", "evenements": [9]}).status_code == 404
    assert client.delete(f"/api/recaps/{recap}").status_code == 204 and client.get(f"/api/recaps/{recap}").status_code == 404


@pytest.mark.parametrize("texte, attendu", [("vingt-deux fois et 9 rires", {22, 9}), ("une photo, un rire", set()), ("quatre-vingt-dix {p12}", {90}),
                                            ("trois cents", {300}), ("Deux ou trois", {2, 3})])
def test_nombres(texte, attendu):
    assert nombres(texte) == attendu


@pytest.mark.parametrize("texte, combien", [
    ("Six sourires sur 6.", 0), ("Sept sourires.", 1), ("Toujours là.", 0), ("Jamais là.", 1), ("{p1} et {p2}.", 0), ("{p3} aussi.", 1), ("Son retard habituel.", 1)])
def test_signalements(texte, combien):
    k = {"id": "c1", "personne": "p1", "lien": "sourit", "contexte": {"lien": "est_a_cote_de", "autre": "p2"}, "dans": {"oui": 6, "total": 6}, "hors": {"oui": 4, "total": 14}}
    assert len(signaler({"sources": {"c1": k}}, {"texte": texte, "sources": ["c1"]}, 1, ["Le retard de {p2}"])) == combien


@pytest.mark.parametrize("texte, signales", [
    # Des gens, jusqu'à la taille du groupe
    ("Merci à vous cinq.", []), ("Vous êtes cinq dans l'herbe.", []), ("Aucun des cinq ne rit.", []), ("Chez les trois autres, rien.", []),
    ("La caisse, portée à deux, en riant.", []), ("Vous souriez tous les deux.", []), ("All five of you laughed.", []), ("The other three left.", []),
    ("Vous êtes cinq sur la photo.", []), ("Tous les cinq sur un banc.", []), ("Vous êtes neuf dans l'herbe.", [9]),
    # Des photos ou des moments : toujours une source
    ("{p1} rit cinq fois.", [5]), ("Sur les cinq photos, {p1} rit.", [5]), ("Il a deux chapeaux.", [2]), ("Cinq sourires.", [5]), ("The five times.", [5]),
    ("Les 5 sur 9.", [5, 9]), ("Les cinq sur neuf.", [5, 9]), ("The five out of nine.", [5, 9]),
    # Dans et hors du contexte, additionnés : 7 fois sur 11, et 4 sans
    ("Sur tes 11 photos, 7 fois. Et 4 fois non.", [])])
def test_un_nombre_de_gens_n_a_pas_besoin_de_source(texte, signales):
    k = {"id": "c1", "personne": "p1", "lien": "rit", "contexte": {"lien": "porte"}, "dans": {"oui": 7, "total": 8}, "hors": {"oui": 0, "total": 3}}
    assert signaler({"sources": {"c1": k}}, {"texte": texte, "sources": ["c1"]}, 1, [], groupe=5) == [
        f"Le chiffre {n} n'est pas dans les sources de cette scène." for n in signales]


def test_la_taille_du_groupe_vient_du_recap(client, recap, conteur):
    conteur.prevues = [lambda d: histoire(d, texte="Vous deux, puis vous quatre.")]  # Karim et Anna
    raconter(client, recap)
    [v] = versions(client, recap)
    signales = client.get(f"/api/histoires/{v['id']}").json()["scenes"][0]["signalements"]
    assert signales == ["Le chiffre 4 n'est pas dans les sources de cette scène."]


def test_les_photos_des_autres_ne_s_additionnent_pas():
    k = {"id": "c1", "personne": "p1", "lien": "mange", "contexte": {"groupe": True}, "dans": {"oui": 6, "total": 13}, "hors": {"oui": 0, "total": 53}}
    assert len(signaler({"sources": {"c1": k}}, {"texte": "Sur tes 66 photos.", "sources": ["c1"]}, 1, [], groupe=5)) == 1
