import json
import re

import pytest
from conftest import png

from recap import moteurs
from recap.moteurs import ErreurMoteur
from recap.signalements import nombres, signaler

KARIM, ANNA = 1, 2


class Conteur:
    """Répond d'abord ce qu'on lui a préparé, puis une histoire correcte tirée de la demande."""

    def __init__(self):
        self.appels, self.prevues = [], []

    def repondre(self, appel):
        self.appels.append(appel)
        if self.prevues:
            prevue = self.prevues.pop(0)
            if isinstance(prevue, Exception):
                raise prevue
            return prevue(appel.demande), "conteur-1"
        return histoire(appel.demande), "conteur-1"


def histoire(d, texte="Une histoire simple.", **reste):
    sources = [k["id"] for k in (*d["constats"], *d["textes"])]
    return {"contrat": "raconter/1", "creation": d["creation"], "croiser": [], "titre": "Le titre", "scenes": [
        {"id": f"s{n}", "role": "accroche", "texte": f"{texte} Partie {'abc'[n - 1]}.", "sources": sources[:2], "images": [i["id"] for i in d["images"][:1]]}
        for n in (1, 2)]} | reste


@pytest.fixture
def conteur(monkeypatch):
    m = Conteur()
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (True, "Prêt"))
    monkeypatch.setattr(moteurs, "ouvrir", lambda *_: m)
    return m


@pytest.fixture
def recap(client, conteur):
    """Karim sourit à côté d'Anna sur 6 photos, jamais seul sur 6 autres. Une anecdote sur les deux."""
    for prenom, accord in (("Karim", "masculin"), ("Anna", "feminin")):
        client.post("/api/evenements/1/participants", json={"prenom": prenom, "accord": accord})
    for n in range(12):
        client.post(f"/api/evenements/1/fichiers?nom={n}.png", content=png((n, 0, 0)))
        lien = lambda **li: client.post(f"/api/extraits/{n + 1}/liens", json=li)
        if n < 6:
            lien(type="est_a_cote_de", personne=KARIM, autre=ANNA)
        lien(type="sourit" if n < 6 else "a_le_visage_neutre", personne=KARIM)
    client.post("/api/evenements/1/anecdotes", json={"texte": "Karim devait garder les clés. Anna les a retrouvées dans le frigo.", "personnes": []})
    client.post("/api/evenements/1/consignes", json={"type": "eviter", "texte": "Le retard d'Anna", "personne_id": ANNA})
    return client.post("/api/recaps", json={"titre": "2026", "evenements": [1]}).json()["id"]


def raconter(client, recap, cibles=(KARIM,), **reste):
    ton = client.get("/api/tons").json()[0]["id"]
    r = client.post(f"/api/recaps/{recap}/histoires", json={"cibles": list(cibles), "moteur_id": 5, "guide_id": ton, **reste})
    if r.status_code == 201:
        client.app.state.ouvriers.attendre(r.json()["session"], 20)
    return r


def versions(client, recap, personne=KARIM):
    return next(h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == personne)["versions"]


def test_demande_sans_aucun_nom(client, recap, conteur):
    assert raconter(client, recap, indications="Plus court pour Karim").status_code == 201
    [appel] = conteur.appels
    d = appel.demande
    assert not re.search("Karim|Anna|1.png", json.dumps(d, ensure_ascii=False)) and not appel.images
    assert d["cible"] == {"type": "personne", "id": "p1", "accord": "masculin"} and d["indications"] == "Plus court pour {p1}"
    assert d["a_respecter"] == ["À éviter : Le retard d'{p2} (concerne {p2})"]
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
    from recap import sessions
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


def test_pas_assez_de_matiere(client, recap):
    lea = client.post("/api/evenements/1/participants", json={"prenom": "Léa"}).json()["id"]
    r = raconter(client, recap, (KARIM, lea))
    assert r.status_code == 409 and "Léa" in r.json()["detail"]
    [h] = [h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == lea]
    assert not h["assez"] and h["matiere"] == 0


def test_recap_modifie_puis_supprime(client, recap):
    assert client.put(f"/api/recaps/{recap}", json={"titre": "Bilan", "evenements": [1]}).status_code == 204
    assert client.get("/api/recaps").json() == [{"id": recap, "titre": "Bilan", "evenements": "Sortie"}]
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
