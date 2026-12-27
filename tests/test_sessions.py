import numpy as np
import pytest
from conftest import png

from recap import moteurs
from recap.communs import sessions
from recap.domaines.analyse import visages
from recap.moteurs import ErreurMoteur

VISAGES, CLAUDE, CODEX = 2, 5, 6


class FauxVisages:
    """Deux personnes par photo, toujours les mêmes, à une légère variation près."""

    def chercher(self, im):
        hasard = np.random.default_rng(im.getpixel((0, 0))[0])
        rendus = []
        for n in range(2):
            v = np.zeros(128, np.float32)
            v[n] = 1
            v += hasard.normal(0, 0.03, 128).astype(np.float32)
            rendus.append(((0.2 + 0.4 * n, 0.2, 0.1, 0.2), (v / np.linalg.norm(v)).astype(np.float32).tobytes()))
        return rendus


class FauxModele:
    def __init__(self, repondre):
        self._repondre, self.appels = repondre, []

    def repondre(self, appel):
        self.appels.append(appel)
        return self._repondre(appel), "essai-1"


def danse(appel):
    return {"contrat": "lier/1", "tache": appel.demande["tache"],
            "liens": [{"lien": "danse", "personne": p["id"]} for p in appel.demande["personnes"]]}


@pytest.fixture
def modele(monkeypatch):
    faux = FauxModele(danse)
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (True, "Prêt"))
    monkeypatch.setattr(moteurs, "ouvrir", lambda m, modele, d: FauxVisages() if m["nom"] == "Visages" else faux)
    return faux


@pytest.fixture
def photos(client):
    for n in range(4):
        client.post(f"/api/evenements/1/fichiers?nom={n}.png", content=png((n * 40, 0, 0), (200, 100)))


def lancer(client, familles, moteur=CLAUDE):
    r = client.post("/api/evenements/1/analyses", json={"familles": familles, "moteur_id": moteur})
    assert r.status_code == 201, r.json()
    for s in r.json()["sessions"]:
        client.app.state.ouvriers.attendre(s, 20)
    return r.json()["sessions"]


def analyse(client):
    a = client.get("/api/evenements/1/analyse").json()
    return {f["id"]: (f["faits"], f["total"]) for f in a["familles"]}, a


def test_les_visages_passent_d_abord_puis_les_liens(client, photos, modele, bdd):
    ouvertes = lancer(client, ["activites", "scene"])
    faits, a = analyse(client)
    assert faits["visages"] == faits["activites"] == faits["scene"] == (4, 4)
    assert [(s["id"], s["etat"], s["modele"]) for s in a["sessions"]] == [(ouvertes[1], "terminee", "essai-1"), (ouvertes[0], "terminee", None)]
    assert len(modele.appels) == 4  # les deux familles d'une image sont demandées ensemble
    groupes = client.get("/api/evenements/1/visages").json()
    assert [len(g["visages"]) for g in groupes] == [4, 4]
    assert client.post("/api/evenements/1/analyses", json={"familles": ["scene"], "moteur_id": CLAUDE}).status_code == 409


def test_nommer_puis_relire(client, photos, modele):
    lancer(client, ["activites"])
    karim = client.post("/api/evenements/1/participants", json={"prenom": "Karim"}).json()["id"]
    a, b = (g["id"] for g in client.get("/api/evenements/1/visages").json())
    assert client.get("/api/evenements/1/relecture").json() == []  # un inconnu attend d'avoir un nom
    assert client.put(f"/api/visages/{a}/nom", json={"personne_id": karim}).status_code == 204
    file = client.get("/api/evenements/1/relecture").json()
    assert [li["type"] for li in file] == ["danse"] * 4 and file[0]["personne"] == karim
    assert client.put(f"/api/liens/{file[0]['id']}/confirme").status_code == 204
    assert client.delete(f"/api/liens/{file[1]['id']}").status_code == 204
    assert len(client.get("/api/evenements/1/relecture").json()) == 2
    assert [li["type"] for li in client.get(f"/api/extraits/{file[0]['extrait_id']}").json()["liens"]] == ["danse"]
    assert len(client.get(f"/api/personnes/{karim}").json()["album"]) == 4
    client.put(f"/api/visages/{b}/ignore")
    assert client.get("/api/evenements/1/visages").json()[-1]["ignoree"]


def test_qui_etait_la(client, photos, modele, bdd):
    """Reconnue ou ajoutée à la main, chaque personne est dans la même liste, avec ses images de cet événement."""
    lancer(client, ["visages"], VISAGES)
    karim, lea = (client.post("/api/evenements/1/participants", json={"prenom": p}).json()["id"] for p in ("Karim", "Léa"))
    groupe = client.get("/api/evenements/1/visages").json()[0]
    client.put(f"/api/visages/{groupe['id']}/nom", json={"personne_id": karim})
    grand = groupe["visages"][-1]["id"]
    bdd.execute("UPDATE apparition SET largeur = 0.3 WHERE id = ?", (grand,))
    la = lambda e: {p["id"]: (p["nb_images"], p["visage"]) for p in client.get(f"/api/evenements/{e}").json()["participants"]}
    assert la(1) == {karim: (4, grand), lea: (0, None)}
    client.post("/api/evenements", json={"nom": "Fête"})
    client.put(f"/api/evenements/2/participants/{karim}")
    assert la(2) == {karim: (0, None)}  # pas vu ici : on ne montre pas une photo d'un autre événement
    partout = {p["id"]: (p["nb_evenements"], p["nb_images"], p["visage"]) for p in client.get("/api/personnes").json()}
    assert partout == {karim: (2, 4, grand), lea: (1, 0, None)}
    assert {e["id"]: e["nb_images"] for e in client.get(f"/api/personnes/{karim}").json()["evenements"]} == {1: 4, 2: 0}
    bdd.execute("UPDATE session SET ecartee = 1")
    assert la(1) == {karim: (0, None), lea: (0, None)}


def test_corriger_un_nom_retire_celui_d_avant(client, photos, modele):
    """On est dans un événement parce qu'on y est vu."""
    lancer(client, ["visages"], VISAGES)
    a, b = (g["id"] for g in client.get("/api/evenements/1/visages").json())
    karim, lea, paul = (client.post("/api/evenements/1/participants", json={"prenom": p}).json()["id"] for p in ("Karim", "Léa", "Paul"))
    ici = lambda: [p["id"] for p in client.get("/api/evenements/1").json()["participants"]]
    nommer = lambda g, p: client.put(f"/api/visages/{g}/nom", json={"personne_id": p})
    nommer(a, karim)
    nommer(a, lea)
    assert ici() == [lea, paul]  # Paul, ajouté sans photo, n'est pas concerné
    nommer(b, lea)
    client.put(f"/api/visages/{b}/ignore")
    assert ici() == [lea, paul]  # encore vue dans l'autre groupe
    tous = [v["id"] for g in client.get("/api/evenements/1/visages").json() if g["id"] == a for v in g["visages"]]
    client.post("/api/visages/separes", json={"apparitions": tous[:1]})
    assert ici() == [lea, paul]
    client.post("/api/visages/separes", json={"apparitions": tous[1:]})
    assert ici() == [paul]


def test_separer_et_fusionner(client, photos, modele):
    lancer(client, ["visages"], VISAGES)
    g = client.get("/api/evenements/1/visages").json()[0]
    assert client.get(f"/api/apparitions/{g['visages'][0]['id']}/visage").headers["content-type"] == "image/jpeg"
    nouveau = client.post("/api/visages/separes", json={"apparitions": [v["id"] for v in g["visages"][:2]]}).json()["id"]
    assert sorted(len(x["visages"]) for x in client.get("/api/evenements/1/visages").json()) == [2, 2, 4]
    assert client.put(f"/api/visages/{g['id']}/avec/{nouveau}").status_code == 204
    assert sorted(len(x["visages"]) for x in client.get("/api/evenements/1/visages").json()) == [4, 4]
    assert client.put("/api/visages/99/nom", json={"personne_id": None}).status_code == 404


def test_deux_visages_d_une_image_sont_deux_personnes():
    v = np.eye(1, 128, dtype=np.float32)[0].tobytes()
    groupes = {f"n{i}": [{"extrait_id": x, "vecteur": v}] for i, x in enumerate([1, 1, 2])}
    assert sorted(map(len, visages._agglomerer(list(groupes), groupes))) == [1, 2]


def test_reponse_refusee_redemandee_puis_abandonnee(client, photos, modele, bdd):
    modele._repondre = lambda appel: {"contrat": "autre"}
    lancer(client, ["scene"])
    assert len(modele.appels) == 4 * sessions.ESSAIS and "Le contrat attendu" in modele.appels[-1].texte
    [s] = [s for s in analyse(client)[1]["sessions"] if s["familles"] == ["scene"]]
    assert (s["etat"], s["echouees"]) == ("terminee", 4)
    modele._repondre = danse_scene
    lancer(client, ["scene"])  # ce qui a échoué se relance
    assert analyse(client)[0]["scene"] == (4, 4)


def danse_scene(appel):
    return {"contrat": "lier/1", "tache": appel.demande["tache"], "liens": [{"lien": "se_passe_en_interieur"}]}


def en_panne(appel):
    raise ErreurMoteur("Limite d'utilisation atteinte.")


def test_panne_pause_reprise_et_autre_modele(client, photos, modele, monkeypatch, bdd):
    monkeypatch.setattr(sessions.threading.Event, "wait", lambda self, delai=None: self.is_set())
    modele._repondre = en_panne
    [s] = lancer(client, ["scene"])
    [resume] = client.get("/api/sessions?actives=true").json()
    assert (resume["etat"], resume["erreur"], resume["faites"], resume["total"]) == ("pause", "Limite d'utilisation atteinte.", 0, 4)
    assert {t[0] for t in bdd.execute("SELECT etat FROM tache")} == {"attente"}  # rien de perdu
    modele._repondre = danse_scene
    r = client.put(f"/api/sessions/{s}/moteur", json={"moteur_id": CODEX})
    client.app.state.ouvriers.attendre(r.json()["id"], 20)
    assert analyse(client)[0]["scene"] == (4, 4)
    assert client.post(f"/api/sessions/{s}/reprendre").status_code == 409


def test_ecarter_une_session(client, photos, modele):
    modele._repondre = danse_scene
    [s] = lancer(client, ["scene"])
    assert client.get("/api/extraits/1").json()["liens"]
    assert client.post(f"/api/sessions/{s}/ecarter").status_code == 204
    assert client.get("/api/extraits/1").json()["liens"] == [] and analyse(client)[0]["scene"] == (0, 4)
    client.post(f"/api/sessions/{s}/reintegrer")
    assert analyse(client)[0]["scene"] == (4, 4)


def test_un_evenement_analyse_ou_pas(client, photos, modele):
    analyses = lambda: [e["analyse"] for e in client.get("/api/evenements").json()]
    client.post("/api/evenements", json={"nom": "Fête"})
    assert analyses() == [False, False]
    lancer(client, ["visages"], VISAGES)
    assert analyses() == [False, False]  # des visages, mais rien à raconter
    modele._repondre = danse_scene
    [s] = lancer(client, ["scene"])
    assert analyses() == [False, True]
    client.post(f"/api/sessions/{s}/ecarter")
    assert analyses() == [False, False]
    lien = client.post("/api/extraits/1/liens", json={"type": "se_passe_en_interieur"})
    assert lien.status_code == 201 and analyses() == [False, True]  # relevé à la main
    client.delete(f"/api/liens/{lien.json()['id']}")
    assert analyses() == [False, False]


def test_un_arret_remet_le_travail_en_attente(client, photos, bdd, tmp_path):
    bdd.execute("INSERT INTO session(id, type, moteur_id) VALUES (9, 'lier', 5)")
    bdd.execute("INSERT INTO tache(session_id, extrait_id, famille_id, etat) VALUES (9, 1, 'scene', 'en_cours')")
    sessions.Ouvriers(tmp_path / "recap.db", tmp_path)
    assert tuple(bdd.execute("SELECT s.etat, t.etat FROM session s JOIN tache t ON t.session_id = s.id").fetchone()) == ("pause", "attente")


def test_sans_modele_de_visage(client, photos, monkeypatch):
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (m["nom"] != "Visages", "À installer"))
    r = client.post("/api/evenements/1/analyses", json={"familles": ["activites"], "moteur_id": CLAUDE})
    assert r.status_code == 409 and "visages" in r.json()["detail"]
    r = client.post("/api/evenements/1/analyses", json={"familles": ["textes"], "moteur_id": VISAGES})
    assert r.status_code == 409 and "ne sait pas" in r.json()["detail"]


# ---- Le modèle proposé d'avance ----

def proposes(client):
    return {t: m["nom"] for m in client.get("/api/moteurs").json() for t in m["defaut_pour"]}


@pytest.fixture
def pretes(client, monkeypatch, bdd):
    """Toutes les IA sont prêtes, et une fonction qui fait comme si l'une avait travaillé."""
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (True, "Prêt"))
    client.post("/api/evenements/1/anecdotes", json={"texte": "Il a plu.", "personnes": []})

    def travailler(moteur, travail, ecartee=0):
        famille = bdd.execute("SELECT 1 FROM famille WHERE id = ?", (travail,)).fetchone()
        s = bdd.execute("INSERT INTO session(type, moteur_id, etat, ecartee) VALUES (?, ?, 'terminee', ?)",
                        ("lier" if famille else travail, moteur, ecartee)).lastrowid
        if famille:
            bdd.execute("INSERT INTO tache(session_id, extrait_id, famille_id, etat) VALUES (?, 1, ?, 'terminee')", (s, travail))
    return travailler


def test_au_debut_seulement_ce_qui_reste_sur_l_ordinateur(client, pretes):
    p = proposes(client)
    assert (p["visages"], p["expressions"], p["positions"]) == ("Visages", "MediaPipe visage", "Recap")
    assert not {"raconter", "activites", "textes", "deduire_marque"} & set(p)


def test_la_derniere_ia_utilisee_est_proposee(client, pretes):
    pretes(CLAUDE, "raconter")
    p = proposes(client)
    assert p["raconter"] == p["textes"] == p["deduire_marque"] == p["decorer"] == "Claude Code"
    assert "activites" not in p  # elle n'a jamais reçu de photos
    pretes(CODEX, "activites")
    p = proposes(client)
    assert p["activites"] == p["scene"] == "Codex" and p["raconter"] == "Claude Code"
    assert p["expressions"] == "MediaPipe visage"  # un modèle spécialisé d'abord...
    pretes(CODEX, "expressions")
    assert proposes(client)["expressions"] == "Codex"  # ... sauf si le créateur en a pris un autre
    pretes(CODEX, "raconter")
    assert proposes(client)["raconter"] == "Codex"


def test_une_session_ecartee_ou_une_ia_absente_ne_compte_pas(client, pretes, monkeypatch):
    pretes(CLAUDE, "raconter")
    pretes(CODEX, "raconter", ecartee=1)
    assert proposes(client)["raconter"] == "Claude Code"
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (m["nom"] != "Claude Code", ""))
    assert "raconter" not in proposes(client)


def test_une_ia_reliee_n_est_pas_proposee_quand_on_attend_sa_reponse(client, pretes):
    client.post("/api/connexions", json={"nom": "Mon IA"})
    relie = next(m["id"] for m in client.get("/api/moteurs").json() if m["nom"] == "Mon IA")
    pretes(relie, "raconter")
    p = proposes(client)
    assert p["raconter"] == "Mon IA" and "deduire_marque" not in p


def test_le_modele_choisi_est_celui_qui_travaille_puis_celui_qu_on_propose(client, photos, modele, monkeypatch):
    ouverts = []
    monkeypatch.setattr(moteurs, "ouvrir", lambda m, nom, d: ouverts.append(nom) or modele)
    modele._repondre = silence
    r = client.post("/api/evenements/1/analyses", json={"familles": ["scene"], "moteur_id": CLAUDE, "modele": "claude-sonnet-5-6"})
    client.app.state.ouvriers.attendre(r.json()["sessions"][-1], 20)
    assert set(ouverts) == {"claude-sonnet-5-6"}
    pour = lambda travail: [(m["id"], x["nom"]) for m in client.get("/api/moteurs").json() for x in m["modeles"] if travail in x["defaut_pour"]]
    assert pour("scene") == pour("activites") == [(CLAUDE, "claude-sonnet-5-6")]


def test_chez_ollama_un_modele_en_ligne_n_est_pas_propose_a_la_place_d_un_local(client, pretes, bdd):
    ollama = {"nom": "Ollama", "protocole": "openai", "adresse": "http://localhost:11434/v1", "modele": "gemma"}
    id_ = client.post("/api/moteurs", json=ollama).json()["id"]
    client.post(f"/api/moteurs/{id_}/modeles", json={"nom": "gpt-oss:120b-cloud"})
    pretes(id_, "activites")
    bdd.execute("UPDATE session SET modele = 'gemma'")
    client.delete(f"/api/moteurs/{id_}/modeles", params={"nom": "gemma"})
    assert "activites" not in proposes(client)  # les photos étaient restées ici


def test_un_modele_qui_ne_regarde_pas_les_photos_est_refuse(client, photos, modele):
    client.post(f"/api/moteurs/{CLAUDE}/modeles", json={"nom": "texte-seul", "images": False})
    r = client.post("/api/evenements/1/analyses", json={"familles": ["scene"], "moteur_id": CLAUDE, "modele": "texte-seul"})
    assert r.status_code == 409 and "ne regarde pas les photos" in r.json()["detail"]


# ---- La détection automatique ----

def detecter(client):
    ouvertes = client.post("/api/evenements/1/detection").json()["sessions"]
    for s in ouvertes:
        client.app.state.ouvriers.attendre(s, 20)
    return ouvertes


def silence(appel):
    return {"contrat": "lier/1", "tache": appel.demande["tache"], "liens": []}


def test_detection_automatique(client, photos, modele):
    modele._repondre = silence
    assert analyse(client)[1]["a_detecter"]
    assert len(detecter(client)) == 4  # visages, positions, expressions, postures
    faits, a = analyse(client)
    assert {f: n for f, (n, _) in faits.items() if n} == {"visages": 4, "positions": 4, "expressions": 4, "postures": 4}
    assert not a["a_detecter"] and all(s["auto"] and s["etat"] == "terminee" for s in a["sessions"])
    assert detecter(client) == []
    client.post("/api/evenements/1/fichiers?nom=neuve.png", content=png((9, 9, 9), (200, 100)))
    assert analyse(client)[1]["a_detecter"] and len(detecter(client)) == 4  # seulement la nouvelle
    assert analyse(client)[0]["expressions"] == (5, 5)


def test_detection_sans_modele(client, photos, modele, monkeypatch):
    modele._repondre = silence
    manque = {"Visages", "MediaPipe posture"}
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (m["nom"] not in manque, "À installer"))
    assert not analyse(client)[1]["a_detecter"] and detecter(client) == []  # sans les visages, rien n'est possible
    manque.remove("Visages")
    assert len(detecter(client)) == 3
    manque.clear()
    assert analyse(client)[1]["a_detecter"] and len(detecter(client)) == 1  # installé plus tard : on rattrape


def test_detection_ne_recommence_pas_ce_qui_a_echoue(client, photos, modele, bdd, tmp_path):
    modele._repondre = silence
    abimee = tmp_path / bdd.execute("SELECT chemin FROM fichier ORDER BY id").fetchone()[0]
    abimee.write_bytes(abimee.read_bytes()[:60])
    detecter(client)
    faits, a = analyse(client)
    assert faits["visages"] == faits["postures"] == (3, 4)
    assert {(s["etat"], s["echouees"]) for s in a["sessions"]} == {("terminee", 1)} and not a["a_detecter"]


def test_detection_reprend_seule_apres_un_arret(client, photos, modele, bdd, tmp_path):
    bdd.execute("""INSERT INTO session(id, type, moteur_id, reglages) VALUES (9, 'lier', 2, '{"evenement": 1, "auto": true}')""")
    bdd.execute("INSERT INTO tache(session_id, extrait_id, famille_id, etat) VALUES (9, 1, 'visages', 'en_cours')")
    sessions.Ouvriers(tmp_path / "recap.db", tmp_path).attendre(9, 20)
    assert bdd.execute("SELECT etat FROM session WHERE id = 9").fetchone()[0] == "terminee"


def test_detection_en_pause_attend(client, photos, modele, bdd):
    bdd.execute("""INSERT INTO session(id, type, moteur_id, etat, reglages) VALUES (9, 'lier', 2, 'pause', '{"evenement": 1, "auto": true}')""")
    bdd.execute("INSERT INTO tache(session_id, extrait_id, famille_id) VALUES (9, 1, 'visages')")
    assert not analyse(client)[1]["a_detecter"] and detecter(client) == []
