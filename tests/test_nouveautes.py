"""« Du nouveau depuis ce récap » : ce qu'une histoire n'a pas lu, sans la dire fausse."""
import json

import pytest
from conftest import ANNA, KARIM, histoire, png, raconter

PLUS_TARD = "datetime('now', '+1 hour')"


@pytest.fixture
def raconte(client, recap, conteur):
    client.post("/api/evenements/1/anecdotes", json={"texte": "Anna est arrivée la première.", "personnes": []})
    assert raconter(client, recap, (None, KARIM, ANNA)).status_code == 201
    return recap


def du_recap(client, recap):
    return client.get(f"/api/recaps/{recap}").json()["nouveau"]


def de(client, recap, personne):
    return next(h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == personne)["nouveau"]


def versions(client, recap, personne=KARIM):
    return next(h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == personne)["versions"]


def anecdote(client, bdd, texte, evenement=1):
    """Une anecdote arrivée après l'histoire : à la seconde près, les dates seraient les mêmes."""
    r = client.post(f"/api/evenements/{evenement}/anecdotes", json={"texte": texte, "personnes": []})
    assert r.status_code == 201
    bdd.execute(f"UPDATE anecdote SET cree_le = {PLUS_TARD} WHERE id = (SELECT MAX(id) FROM anecdote)")


def photo(client, bdd, personne=None, evenement=1, couleur=(0, 200, 0)):
    """Une photo ajoutée plus tard ; analysée seulement si on dit qui y sourit."""
    f = client.post(f"/api/evenements/{evenement}/fichiers?nom=n.png", content=png(couleur)).json()["id"]
    bdd.execute(f"UPDATE fichier SET ajoute_le = {PLUS_TARD} WHERE id = ?", (f,))
    x = bdd.execute("SELECT id FROM extrait WHERE fichier_id = ?", (f,)).fetchone()["id"]
    if personne:
        client.post(f"/api/extraits/{x}/liens", json={"type": "sourit", "personne": personne})
        bdd.execute(f"UPDATE lien SET cree_le = {PLUS_TARD} WHERE extrait_id = ?", (x,))
    return x


def test_rien_de_nouveau_juste_apres(client, raconte):
    assert du_recap(client, raconte) == {} and client.get("/api/recaps").json()[0]["nouveau"] == {}


def test_un_recap_sans_histoire_ne_signale_rien(client, recap, bdd):
    anecdote(client, bdd, "Karim a chanté.")
    assert du_recap(client, recap) == {}


def test_une_anecdote_compte_pour_ceux_dont_elle_parle(client, raconte, bdd):
    anecdote(client, bdd, "Karim a chanté.")
    assert du_recap(client, raconte) == {"anecdote": 1}
    assert [de(client, raconte, p) for p in (None, KARIM, ANNA)] == [{"anecdote": 1}, {"anecdote": 1}, {}]
    assert not any(v["a_revoir"] for p in (None, KARIM, ANNA) for v in versions(client, raconte, p))  # incomplète, pas fausse


def test_une_photo_compte_une_fois_analysee(client, raconte, bdd):
    x = photo(client, bdd)
    assert du_recap(client, raconte) == {}
    client.post(f"/api/extraits/{x}/liens", json={"type": "sourit", "personne": ANNA})
    bdd.execute(f"UPDATE lien SET cree_le = {PLUS_TARD} WHERE extrait_id = ?", (x,))
    assert du_recap(client, raconte) == {"photo": 1}
    assert [de(client, raconte, p) for p in (None, KARIM, ANNA)] == [{"photo": 1}, {}, {"photo": 1}]
    client.delete(f"/api/liens/{bdd.execute('SELECT id FROM lien WHERE extrait_id = ?', (x,)).fetchone()['id']}")
    assert du_recap(client, raconte) == {}


def test_un_nouveau_lien_sur_une_photo_deja_lue_ne_compte_pas(client, raconte, bdd):
    client.post("/api/extraits/1/liens", json={"type": "danse", "personne": KARIM})
    bdd.execute(f"UPDATE lien SET cree_le = {PLUS_TARD} WHERE id = (SELECT MAX(id) FROM lien)")
    assert du_recap(client, raconte) == {}


def test_un_lien_a_relire_ne_compte_pas_encore(client, raconte, bdd):
    x = photo(client, bdd)
    bdd.execute("INSERT INTO session(type, moteur_id) VALUES ('lier', 1)")
    incertain = bdd.execute("SELECT id FROM type_lien WHERE fiabilite = 'C' AND concerne = 'extrait' OR fiabilite = 'C' LIMIT 1").fetchone()["id"]
    bdd.execute(f"INSERT INTO lien(type_lien_id, extrait_id, session_id, cree_le) VALUES (?, ?, (SELECT MAX(id) FROM session), {PLUS_TARD})", (incertain, x))
    assert du_recap(client, raconte) == {}
    bdd.execute(f"INSERT INTO lien(type_lien_id, extrait_id, cree_le) VALUES (?, ?, {PLUS_TARD})", (incertain, x))  # confirmé
    assert du_recap(client, raconte) == {"photo": 1}


def test_un_document_compte_des_son_ajout(client, raconte, bdd):
    f = client.post("/api/evenements/1/fichiers?nom=n.txt", content="Anna a gagné la course.".encode()).json()["id"]
    bdd.execute(f"UPDATE fichier SET ajoute_le = {PLUS_TARD} WHERE id = ?", (f,))
    assert [de(client, raconte, p) for p in (None, KARIM, ANNA)] == [{"document": 1}, {}, {"document": 1}]


def test_un_evenement_ajoute_apres_coup_compte_en_entier(client, recap, conteur, bdd):
    client.post("/api/evenements", json={"nom": "Fête"})
    client.post("/api/evenements/2/anecdotes", json={"texte": "Karim a dansé.", "personnes": []})  # plus ancienne que l'histoire
    raconter(client, recap)
    assert du_recap(client, recap) == {}
    client.put(f"/api/recaps/{recap}", json={"titre": "2026", "evenements": [1, 2]})
    assert du_recap(client, recap) == {"anecdote": 1}
    lu = lambda e: client.get(f"/api/recaps?evenement={e}").json()[0]["nouveau"]
    assert (lu(1), lu(2)) == ({}, {"anecdote": 1})  # la page d'un événement ne parle que de lui
    raconter(client, recap)
    client.put(f"/api/creations/{versions(client, recap)[0]['id']}/choisie")
    assert du_recap(client, recap) == {}


def test_c_est_la_version_choisie_qui_compte(client, recap, conteur, bdd):
    raconter(client, recap)
    anecdote(client, bdd, "Karim a chanté.")
    bdd.execute("UPDATE anecdote SET cree_le = datetime('now', '-1 hour')")  # déjà là quand la suivante s'écrit
    bdd.execute("UPDATE creation SET cree_le = datetime('now', '-2 hours')")
    raconter(client, recap)
    anecdote(client, bdd, "Karim a ri.")
    assert du_recap(client, recap) == {"anecdote": 1}


def test_corriger_ou_refaire_une_scene_ne_lit_rien_de_plus(client, recap, conteur, bdd):
    raconter(client, recap)
    lu = lambda id_: json.loads(bdd.execute("SELECT contenu FROM creation WHERE id = ?", (id_,)).fetchone()["contenu"])["lu"]
    [v] = versions(client, recap)
    avant = lu(v["id"])
    assert avant["evenements"] == [1] and avant["le"]
    anecdote(client, bdd, "Karim a chanté.")
    client.post(f"/api/histoires/{v['id']}/corrections", json={"titre": "Autre", "textes": {"s1": "Karim.", "s2": "Anna."}})
    assert du_recap(client, recap) == {"anecdote": 1} and lu(versions(client, recap)[0]["id"]) == avant
    conteur.prevues = [lambda d: histoire(d, texte="Mieux.")]
    raconter(client, recap, depuis=v["id"], a_refaire=["s2"])
    assert versions(client, recap)[0]["version"] == 3 and lu(versions(client, recap)[0]["id"]) == avant


def test_une_histoire_d_avant_ce_changement(client, recap, conteur, bdd):
    """Elle n'a rien noté : seules les dates comptent, et une correction à la main garde celle de la version d'origine."""
    raconter(client, recap)
    [v] = versions(client, recap)
    bdd.execute("DROP TRIGGER creation_figee")
    bdd.execute("UPDATE creation SET contenu = json_remove(contenu, '$.lu')")
    client.post("/api/evenements", json={"nom": "Fête"})
    client.post("/api/evenements/2/anecdotes", json={"texte": "Karim a dansé.", "personnes": []})
    bdd.execute("UPDATE anecdote SET cree_le = datetime('now', '-1 day')")
    client.put(f"/api/recaps/{recap}", json={"titre": "2026", "evenements": [1, 2]})
    assert du_recap(client, recap) == {}
    anecdote(client, bdd, "Karim a chanté.")
    assert du_recap(client, recap) == {"anecdote": 1}
    client.post(f"/api/histoires/{v['id']}/corrections", json={"titre": "Autre", "textes": {"s1": "Karim."}})
    bdd.execute("UPDATE creation SET cree_le = datetime('now', '+2 hours') WHERE session_id IS NULL")
    assert du_recap(client, recap) == {"anecdote": 1}
