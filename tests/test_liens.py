import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from recap.entrees.serveur import creer_app
from recap.socle import base

KARIM, LEA, PAUL = 1, 2, 3
PHOTO, ANECDOTE = 1, 2
TEXTE = "Karim a dit : « on est\nlarges ». Léa a retrouvé les clés."


@pytest.fixture
def client(tmp_path):
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        c.post("/api/evenements", json={"nom": "Sortie"})
        for prenom in ("Karim", "Léa", "Paul"):
            c.post("/api/evenements/1/participants", json={"prenom": prenom})
        image = io.BytesIO()
        Image.new("RGB", (8, 8)).save(image, "PNG")
        c.post("/api/evenements/1/fichiers?nom=a.png", content=image.getvalue())
        c.post("/api/evenements/1/anecdotes", json={"texte": TEXTE, "personnes": [KARIM]})
        yield c


@pytest.fixture
def ecrire(tmp_path):
    def requete(sql):
        c = base.connecter(tmp_path / "recap.db")
        try:
            return [tuple(ligne) for ligne in c.execute(sql)]
        finally:
            c.close()
    return requete


def lier(client, type_, personne=None, extrait=PHOTO, **reste) -> int:
    r = client.post(f"/api/extraits/{extrait}/liens", json={"type": type_, "personne": personne, **reste})
    assert r.status_code == 201, r.json()
    return r.json()["id"]


def ouvrir(client, extrait=PHOTO):
    return client.get(f"/api/extraits/{extrait}").json()


def liens(client, extrait=PHOTO):
    return {(li["type"], li["personne"], li["autre"], li["texte"]) for li in ouvrir(client, extrait)["liens"]}


def presents(client, extrait=PHOTO):
    return [p["id"] for p in ouvrir(client, extrait)["personnes"]]


def test_familles(client):
    familles = {f["id"]: f for f in client.get("/api/familles").json()}
    assert familles["textes"]["type_extrait"] == "texte"
    assert {"id": "sourit", "libelle": "sourit", "serie": "expression", "concerne": "personne",
            "precise": "rien"} in familles["expressions"]["types"]


def test_placer_et_enlever(client):
    for _ in range(2):  # sans effet la seconde fois
        assert client.put(f"/api/extraits/{PHOTO}/personnes/{LEA}").status_code == 204
    assert presents(client) == [LEA]
    lier(client, "danse", LEA)
    assert client.delete(f"/api/extraits/{PHOTO}/personnes/{LEA}").status_code == 204
    assert presents(client) == [] and liens(client) == set()
    assert client.delete(f"/api/extraits/{PHOTO}/personnes/{LEA}").status_code == 404


def test_une_personne_concernee_est_deja_dans_l_anecdote(client):
    assert ouvrir(client, ANECDOTE)["personnes"] == [{"id": KARIM, "prenom": "Karim", "nom": None, "concernee": True}]


def test_les_trois_precisions(client):
    lier(client, "danse", KARIM)
    lier(client, "tient", KARIM, texte="  une   pancarte ")
    lier(client, "tient_par_l_epaule", KARIM, autre=LEA)
    lier(client, "se_passe_en_exterieur")
    assert liens(client) == {("danse", KARIM, None, None), ("tient", KARIM, None, "une pancarte"),
                             ("tient_par_l_epaule", KARIM, LEA, None), ("se_passe_en_exterieur", None, None, None)}
    assert presents(client) == [KARIM, LEA]
    evenement = client.get("/api/evenements/1").json()
    assert (evenement["fichiers"][0]["extraits"], evenement["fichiers"][0]["nb_liens"]) == ([PHOTO], 4)
    assert (evenement["anecdotes"][0]["extrait_id"], evenement["anecdotes"][0]["nb_liens"]) == (ANECDOTE, 0)


def test_un_seul_lien_par_serie(client):
    lier(client, "sourit", LEA)
    lier(client, "sourit", KARIM)
    lier(client, "se_passe_en_interieur")
    lier(client, "rit", KARIM)
    lier(client, "se_passe_en_exterieur")
    attendu = {("sourit", LEA, None, None), ("rit", KARIM, None, None), ("se_passe_en_exterieur", None, None, None)}
    assert liens(client) == attendu
    lier(client, "sourit", KARIM)  # et on peut revenir en arrière
    assert liens(client) == attendu - {("rit", KARIM, None, None)} | {("sourit", KARIM, None, None)}


def test_reciproque(client):
    id_ = lier(client, "est_a_cote_de", KARIM, autre=LEA)
    lier(client, "est_a_cote_de", LEA, autre=PAUL)
    paire = {("est_a_cote_de", LEA, PAUL, None), ("est_a_cote_de", PAUL, LEA, None)}
    assert liens(client) == paire | {("est_a_cote_de", KARIM, LEA, None), ("est_a_cote_de", LEA, KARIM, None)}
    assert client.delete(f"/api/liens/{id_}").status_code == 204
    assert liens(client) == paire


def test_un_lien_retire_ne_revient_que_par_le_createur(client, ecrire):
    assert client.delete(f"/api/liens/{lier(client, 'sourit', KARIM)}").status_code == 204
    ecrire("INSERT INTO moteur(nom, genre) VALUES ('Essai', 'local') RETURNING id")
    ecrire("INSERT INTO session(type, moteur_id) VALUES ('lier', 1) RETURNING id")
    ecrire("""INSERT INTO lien(type_lien_id, extrait_id, apparition_id, session_id)
              SELECT 'sourit', extrait_id, id, 1 FROM apparition RETURNING id""")
    assert liens(client) == set()
    lier(client, "sourit", KARIM)
    assert liens(client) == {("sourit", KARIM, None, None)}
    assert ecrire("SELECT COUNT(*) FROM lien") == [(2,)]


def test_citation_mot_pour_mot(client):
    lier(client, "a_dit", KARIM, ANECDOTE, texte="on est larges")
    assert liens(client, ANECDOTE) == {("a_dit", KARIM, None, "on est larges")}
    r = client.post(f"/api/extraits/{ANECDOTE}/liens", json={"type": "a_dit", "personne": KARIM, "texte": "on est bien"})
    assert r.status_code == 422 and "mot pour mot" in r.json()["detail"]


@pytest.mark.parametrize("corps", [
    {"type": "est_heureux", "personne": KARIM}, {"type": "a_fait", "personne": KARIM, "texte": "x"},
    {"type": "sourit"}, {"type": "se_passe_en_interieur", "personne": KARIM},
    {"type": "trinque_avec", "personne": KARIM}, {"type": "sourit", "personne": KARIM, "autre": LEA},
    {"type": "trinque_avec", "personne": KARIM, "autre": KARIM}, {"type": "tient", "personne": KARIM, "texte": " "},
    {"type": "sourit", "personne": KARIM, "texte": "x"}, {"type": "tient", "personne": KARIM, "texte": "x" * 81}])
def test_lien_refuse(client, corps):
    r = client.post(f"/api/extraits/{PHOTO}/liens", json=corps)
    assert r.status_code == 422 and isinstance(r.json()["detail"], str)
    assert ouvrir(client)["liens"] == [] and presents(client) == []


def test_supprimer_une_personne_supprime_ses_liens(client, ecrire):
    lier(client, "est_a_cote_de", KARIM, autre=LEA)
    lier(client, "sourit", LEA)
    assert client.delete(f"/api/personnes/{KARIM}").status_code == 204
    assert liens(client) == {("sourit", LEA, None, None)}
    assert ecrire("SELECT personne_id FROM apparition") == [(LEA,)]


@pytest.mark.parametrize("methode, chemin, corps", [
    ("GET", "extraits/9", None), ("PUT", "extraits/9/personnes/1", None), ("PUT", "extraits/1/personnes/9", None),
    ("POST", "extraits/9/liens", {"type": "sourit", "personne": 1}),
    ("POST", "extraits/1/liens", {"type": "sourit", "personne": 9}), ("DELETE", "liens/9", None)])
def test_introuvable(client, methode, chemin, corps):
    assert client.request(methode, f"/api/{chemin}", json=corps).status_code == 404
