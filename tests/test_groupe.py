import pytest
from conftest import png
from fastapi.testclient import TestClient

from recap.entrees.serveur import creer_app
from recap.socle import base


@pytest.fixture
def client(tmp_path):
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        c.post("/api/evenements", json={"nom": "Sortie"})
        c.post("/api/evenements", json={"nom": "Fête"})
        yield c


@pytest.fixture
def lire(tmp_path):
    def requete(sql):
        c = base.connecter(tmp_path / "recap.db")
        try:
            return [tuple(ligne) for ligne in c.execute(sql)]
        finally:
            c.close()
    return requete


def ajouter(client, prenom, evenement=1, **reste) -> int:
    r = client.post(f"/api/evenements/{evenement}/participants", json={"prenom": prenom, **reste})
    assert r.status_code == 201
    return r.json()["id"]


def raconter(client, texte="Karim a perdu les clés.", **reste) -> int:
    r = client.post("/api/evenements/1/anecdotes", json={"texte": texte, **reste})
    assert r.status_code == 201
    return r.json()["id"]


def ouvrir(client, evenement=1):
    return client.get(f"/api/evenements/{evenement}").json()


def test_participants(client):
    ajouter(client, "Paul")
    karim = ajouter(client, " Karim ", accord="masculin", surnoms=["Kim", "kim", "karim", "K"])
    assert [p["prenom"] for p in ouvrir(client)["participants"]] == ["Karim", "Paul"]
    assert ouvrir(client)["participants"][0] == {
        "id": karim, "prenom": "Karim", "nom": None, "accord": "masculin", "surnoms": ["Kim", "K"], "nb_images": 0, "visage": None, "photo": None}
    assert ouvrir(client, 2)["participants"] == []


def test_une_personne_dans_deux_evenements(client):
    lea = ajouter(client, "Léa")
    for _ in range(2):  # sans effet la seconde fois
        assert client.put(f"/api/evenements/2/participants/{lea}").status_code == 204
    assert [p["id"] for p in ouvrir(client, 2)["participants"]] == [lea]
    assert client.delete(f"/api/evenements/1/participants/{lea}").status_code == 204
    assert ouvrir(client)["participants"] == []
    assert [p["id"] for p in client.get("/api/personnes").json()] == [lea]


def test_modifier_une_personne(client):
    lea = ajouter(client, "Léa", surnoms=["Lili"], accord="feminin")
    assert client.put(f"/api/personnes/{lea}", json={"prenom": "Léa", "nom": "B.", "surnoms": ["Lélé"]}).status_code == 204
    assert client.get("/api/personnes").json() == [
        {"id": lea, "prenom": "Léa", "nom": "B.", "accord": None, "surnoms": ["Lélé"], "nb_images": 0, "visage": None, "nb_evenements": 1}]


def test_la_fiche_montre_ses_evenements(client):
    lea, paul = ajouter(client, "Léa"), ajouter(client, "Paul")
    client.put("/api/evenements/2", json={"nom": "Fête", "debut": "2026-06-14"})
    client.put(f"/api/evenements/2/participants/{lea}")
    siens = lambda p: client.get(f"/api/personnes/{p}").json()["evenements"]
    assert siens(lea) == [{"id": 2, "nom": "Fête", "debut": "2026-06-14", "fin": None, "nb_images": 0},
                          {"id": 1, "nom": "Sortie", "debut": None, "fin": None, "nb_images": 0}]
    assert [e["id"] for e in siens(paul)] == [1]
    assert {p["id"]: p["nb_evenements"] for p in client.get("/api/personnes").json()} == {lea: 2, paul: 1}
    client.delete(f"/api/evenements/1/participants/{paul}")
    assert siens(paul) == [] and client.get(f"/api/personnes/{paul}").json()["nb_evenements"] == 0


@pytest.mark.parametrize("corps", [{}, {"prenom": " "}, {"prenom": "x", "accord": "autre"}, {"prenom": "x", "surnoms": [""]}])
def test_personne_invalide(client, corps):
    assert client.post("/api/evenements/1/participants", json=corps).status_code == 422
    assert client.get("/api/personnes").json() == []


def test_anecdote(client, lire):
    karim, lea = ajouter(client, "Karim"), ajouter(client, "Léa")
    id_ = raconter(client, auteur_id=lea, personnes=[karim, karim])
    assert ouvrir(client)["anecdotes"] == [{
        "id": id_, "texte": "Karim a perdu les clés.", "extrait_id": 1, "nb_liens": 0,
        "auteur": {"id": lea, "prenom": "Léa", "nom": None},
        "personnes": [{"id": karim, "prenom": "Karim", "nom": None}], "fichiers": []}]
    assert lire("SELECT anecdote_id, type, texte FROM extrait") == [(id_, "texte", "Karim a perdu les clés.")]


def test_anecdote_sur_une_photo(client):
    photo, ailleurs = (client.post(f"/api/evenements/{e}/fichiers?nom=a.png", content=png()).json()["id"] for e in (1, 2))
    id_ = raconter(client, fichiers=[photo, photo])
    lue = lambda: ouvrir(client)["anecdotes"][0]["fichiers"]
    assert lue() == [photo]
    assert client.post("/api/evenements/1/anecdotes", json={"texte": "x", "fichiers": [ailleurs]}).status_code == 404
    assert client.put(f"/api/anecdotes/{id_}", json={"texte": "Autre", "fichiers": []}).status_code == 204
    assert lue() == []
    client.put(f"/api/anecdotes/{id_}", json={"texte": "Autre", "fichiers": [photo]})
    client.delete(f"/api/fichiers/{photo}")
    assert lue() == []  # l'anecdote reste, sans sa photo


def test_modifier_une_anecdote_refait_son_extrait(client, lire):
    karim, lea = ajouter(client, "Karim"), ajouter(client, "Léa")
    id_ = raconter(client, personnes=[karim])
    c = "INSERT INTO lien(type_lien_id, extrait_id, texte) SELECT 'rapporte_un_imprevu', id, 'clés' FROM extrait RETURNING id"
    lire(c)
    meme_texte = {"texte": "Karim a perdu les clés.", "personnes": [lea], "auteur_id": karim}
    assert client.put(f"/api/anecdotes/{id_}", json=meme_texte).status_code == 204
    assert lire("SELECT COUNT(*) FROM lien") == [(1,)]
    [a] = ouvrir(client)["anecdotes"]
    assert ([p["id"] for p in a["personnes"]], a["auteur"]["id"]) == ([lea], karim)

    assert client.put(f"/api/anecdotes/{id_}", json={"texte": "Léa les a retrouvées."}).status_code == 204
    assert lire("SELECT COUNT(*) FROM lien") == [(0,)]
    assert lire("SELECT texte FROM extrait") == [("Léa les a retrouvées.",)]
    [a] = ouvrir(client)["anecdotes"]
    assert (a["personnes"], a["auteur"]) == ([], None)


def test_supprimer_une_personne_garde_l_anecdote(client):
    karim = ajouter(client, "Karim", surnoms=["Kim"])
    raconter(client, auteur_id=karim, personnes=[karim])
    assert client.delete(f"/api/personnes/{karim}").status_code == 204
    [a] = ouvrir(client)["anecdotes"]
    assert (a["personnes"], a["auteur"]) == ([], None)
    assert ouvrir(client)["participants"] == []


def test_supprimer_une_anecdote(client, lire):
    id_ = raconter(client)
    assert client.delete(f"/api/anecdotes/{id_}").status_code == 204
    assert ouvrir(client)["anecdotes"] == [] and lire("SELECT * FROM extrait") == []


def test_rien_a_moitie_si_la_personne_n_existe_pas(client, lire):
    id_ = raconter(client)
    corps = {"texte": "Autre", "personnes": [99]}
    r = client.post("/api/evenements/1/anecdotes", json=corps)
    assert r.status_code == 404 and "Recharge" in r.json()["detail"]
    assert client.put(f"/api/anecdotes/{id_}", json=corps).status_code == 404
    assert client.post("/api/evenements/1/anecdotes", json={"texte": "Autre", "auteur_id": 99}).status_code == 404
    assert lire("SELECT texte FROM anecdote") == [("Karim a perdu les clés.",)]


@pytest.mark.parametrize("methode, chemin, corps", [
    ("POST", "evenements/9/participants", {"prenom": "Paul"}), ("PUT", "evenements/9/participants/1", None),
    ("PUT", "evenements/1/participants/9", None), ("PUT", "personnes/9", {"prenom": "Paul"}),
    ("DELETE", "personnes/9", None), ("POST", "evenements/9/anecdotes", {"texte": "x"}),
    ("PUT", "anecdotes/9", {"texte": "x"}), ("DELETE", "anecdotes/9", None)])
def test_introuvable(client, methode, chemin, corps):
    assert client.request(methode, f"/api/{chemin}", json=corps).status_code == 404
