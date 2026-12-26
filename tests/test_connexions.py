"""Une IA reliée : ce qu'elle reçoit, ce qu'elle rend, et ce qu'elle ne peut pas atteindre."""
import base64
import io
import json
import stat
import sys
import urllib.error
import urllib.request

import pytest
from conftest import ANNA, KARIM, histoire, png
from fastapi.testclient import TestClient
from test_sessions import FauxVisages
from test_visuels import creer, mise_en_scene, raconte  # noqa: F401

from recap import moteurs
from recap.domaines.connexions import connexions
from recap.entrees import exterieur, mcp, pont
from recap.entrees.exterieur import creer_app_publique
from recap.socle import systeme


class IA:
    """Une IA reliée, vue de son côté : des appels d'outils, et leur texte en retour."""

    def __init__(self, http, adresse):
        self.http, self.chemin = http, adresse[adresse.index("/mcp/"):]

    def message(self, methode, params=None, id_=1):
        return self.http.post(self.chemin, json={"jsonrpc": "2.0", "id": id_, "method": methode, "params": params or {}})

    def contenus(self, outil, **a):
        r = self.message("tools/call", {"name": outil, "arguments": a}).json()["result"]
        self.erreur = r.get("isError", False)
        return r["content"]

    def __call__(self, outil, **a):
        texte = self.contenus(outil, **a)[-1]["text"]
        try:
            return json.loads(texte)
        except ValueError:
            return texte


def relier(client, nom="Mon IA", **reste):
    r = client.post("/api/connexions", json={"nom": nom, **reste})
    assert r.status_code == 201, r.json()
    moteur = next(x["moteur_id"] for x in client.get("/api/connexions").json()["connexions"] if x["id"] == r.json()["id"])
    return IA(client, r.json()["adresse"]), moteur, r.json()["id"]


@pytest.fixture
def photos(client, monkeypatch):
    monkeypatch.setattr(moteurs, "etat", lambda m, d: (True, "Prêt"))
    monkeypatch.setattr(moteurs, "ouvrir", lambda *_: FauxVisages())
    for n in range(3):
        client.post(f"/api/evenements/1/fichiers?nom={n}.png", content=png((n * 40, 0, 0), (200, 100)))


def analyser(client, moteur, familles=("activites",)):
    r = client.post("/api/evenements/1/analyses", json={"familles": list(familles), "moteur_id": moteur})
    assert r.status_code == 201, r.json()
    *avant, sienne = r.json()["sessions"]
    for s in avant:
        client.app.state.ouvriers.attendre(s, 20)
    return sienne


def danse(d):
    return {"contrat": "lier/1", "tache": d["tache"], "liens": [{"lien": "danse", "personne": "v1"}]}


# ---- Le protocole ----

def test_protocole(client):
    ia, *_ = relier(client)
    r = ia.message("initialize", {"protocolVersion": "2025-06-18"}).json()["result"]
    assert r["protocolVersion"] == "2025-06-18" and "voir_session" in r["instructions"]
    assert ia.message("initialize", {"protocolVersion": "1999"}).json()["result"]["protocolVersion"] == mcp.VERSIONS[0]
    outils = ia.message("tools/list").json()["result"]["tools"]
    assert {o["name"] for o in outils} == set(mcp.OUTILS) and all(o["inputSchema"]["type"] == "object" for o in outils)
    assert ia.message("ping", id_="a").json() == {"jsonrpc": "2.0", "id": "a", "result": {}}
    assert ia.message("resources/list").json()["error"]["code"] == -32601
    assert client.post(ia.chemin, json={"jsonrpc": "2.0", "method": "notifications/initialized"}).status_code == 202
    assert client.post(ia.chemin, content=b"{").status_code == 400
    assert client.post(ia.chemin, json=[1]).json()["error"]["code"] == -32600
    assert client.get(ia.chemin).status_code == 405
    assert client.post(ia.chemin, content=b" " * (2 * 1024 * 1024 + 1)).status_code == 413


@pytest.mark.parametrize("arguments", [{}, {"session": "1"}, {"session": True}, {"session": 1, "reponses": [1]}, {"session": 1, "reponses": {}}, []])
def test_arguments_mal_formes(client, arguments):
    ia, *_ = relier(client)
    r = ia.message("tools/call", {"name": "rendre_liens", "arguments": arguments}).json()["result"]
    assert r["isError"] and "inattendue" not in r["content"][0]["text"]


# ---- Les liens ----

def test_analyser_des_photos(client, photos, bdd):
    ia, moteur, _ = relier(client, voir_images=True)
    s = analyser(client, moteur)
    assert ia("voir_session")["sessions"][0] | {"que_faire": ""} == {
        "session": s, "travail": "lier", "etat": "en_cours", "total": 3, "faites": 0, "echouees": 0, "que_faire": ""}
    consignes, *reste = ia.contenus("prochaines_taches", session=s, combien=2)
    assert "lier/1" in reste[0]["text"] and [m["type"] for m in reste] == ["text", "image"] * 2
    assert base64.b64decode(reste[1]["data"])[:2] == b"\xff\xd8"
    r = ia("rendre_liens", session=s, reponses=[danse(json.loads(m["text"])) for m in reste[::2]])
    assert [b["acceptes"] for b in r["bilan"]] == [1, 1] and r["reste"] == 1
    d = json.loads(ia.contenus("prochaines_taches", session=s)[1]["text"])
    assert "session est terminée" in ia("rendre_liens", session=s, reponses=[danse(d)])["suite"]
    assert bdd.execute("SELECT COUNT(*) FROM lien WHERE type_lien_id = 'danse' AND session_id = ?", (s,)).fetchone()[0] == 3
    assert ia("voir_session", session=s)["sessions"][0]["etat"] == "terminee"
    assert "terminée" in ia("prochaines_taches", session=s) and ia.erreur


def test_reponse_refusee_puis_abandonnee(client, photos):
    ia, moteur, _ = relier(client, voir_images=True)
    s = analyser(client, moteur)
    d = json.loads(ia.contenus("prochaines_taches", session=s, combien=1)[1]["text"])
    faux = danse(d) | {"liens": [{"lien": "vole", "personne": "v1"}]}
    bilans = [ia("rendre_liens", session=s, reponses=[faux])["bilan"][0] for _ in range(3)]
    assert "que_faire" in bilans[0] and "abandonnee" in bilans[2]
    assert ia("rendre_liens", session=s, reponses=[danse(d)])["bilan"][0]["refuse"] == ["Cette tâche n'est pas en cours."]


def test_conversation_coupee_le_travail_est_redonne(client, photos):
    ia, moteur, _ = relier(client, voir_images=True)
    s = analyser(client, moteur)
    premiers = ia.contenus("prochaines_taches", session=s, combien=3)
    assert ia.contenus("prochaines_taches", session=s, combien=3) == premiers


def test_visage_ecarte_pendant_que_l_ia_reflechit(client, photos, bdd):
    """v2 deviendrait v1 : ses liens iraient à quelqu'un d'autre."""
    ia, moteur, _ = relier(client, voir_images=True)
    s = analyser(client, moteur)
    d = json.loads(ia.contenus("prochaines_taches", session=s, combien=1)[1]["text"])
    premier = bdd.execute("SELECT grappe_id FROM apparition ORDER BY id LIMIT 1").fetchone()[0]
    client.put(f"/api/visages/{premier}/ignore")
    assert "ont changé" in ia("rendre_liens", session=s, reponses=[danse(d)])["bilan"][0]["refuse"][0]
    d = json.loads(ia.contenus("prochaines_taches", session=s, combien=1)[1]["text"])
    assert len(d["personnes"]) == 1 and ia("rendre_liens", session=s, reponses=[danse(d)])["bilan"][0]["acceptes"] == 1


def test_sans_les_images(client, photos):
    """L'IA ne reçoit que des textes, sans prénoms."""
    ia, moteur, _ = relier(client)
    assert client.post("/api/evenements/1/analyses", json={"familles": ["activites"], "moteur_id": moteur}).status_code == 409
    client.post("/api/evenements/1/participants", json={"prenom": "Karim"})
    client.post("/api/evenements/1/anecdotes", json={"texte": "Karim a perdu les clés.", "personnes": []})
    s = analyser(client, moteur, ["textes"])
    contenus = ia.contenus("prochaines_taches", session=s)
    assert "{p1} a perdu les clés." in contenus[1]["text"] and "Karim" not in str(contenus) and all(m["type"] == "text" for m in contenus)


# ---- Les histoires et les visuels ----

def ecrire(client, recap, moteur, cibles=(KARIM,)):
    ton = client.get("/api/tons").json()[0]["id"]
    r = client.post(f"/api/recaps/{recap}/histoires", json={"cibles": list(cibles), "moteur_id": moteur, "guide_id": ton})
    assert r.status_code == 201, r.json()
    return r.json()["session"]


def test_ecrire_les_histoires(client, recap, bdd):
    ia, moteur, _ = relier(client)
    s = ecrire(client, recap, moteur, [KARIM, None])
    for n in range(2):
        d = ia("commencer_histoire", session=s)
        assert "Karim" not in json.dumps(d, ensure_ascii=False)
        rendu = {k: v for k, v in histoire(d).items() if k != "croiser"}
        r = ia("rendre_histoire", **rendu)
        assert r["accepte"], r
        assert ("Il reste" in r["suite"]) == (n < 1)
    assert "terminée" in r["suite"] and d["creation"] == 2  # le groupe en dernier
    assert bdd.execute("SELECT COUNT(*) FROM creation WHERE contenu IS NOT NULL AND choisie = 1").fetchone()[0] == 2


def test_croiser_reste_d_un_appel_a_l_autre(client, recap):
    ia, moteur, _ = relier(client)
    d = ia("commencer_histoire", session=ecrire(client, recap, moteur))
    demande = {"personne": f"p{KARIM}", "lien": "sourit", "autre": None, "contexte": {"lien": "est_a_cote_de", "autre": f"p{ANNA}", "groupe": None, "periode": None, "evenement": None}}
    r = ia("croiser", creation=d["creation"], demandes=[demande, {**demande, "personne": "Karim"}])
    assert len(r["constats"]) + len(r.get("impossibles", [])) == 2 and "n'est pas une personne" in str(r["impossibles"])
    nouveau = r["constats"][0]["id"]
    assert nouveau not in [k["id"] for k in d["constats"]]
    h = {k: v for k, v in histoire(d).items() if k != "croiser"}
    h["scenes"][0]["sources"] = [nouveau]
    assert ia("rendre_histoire", **h)["accepte"]


def test_ce_qui_arrive_avant_la_reponse_reste_nouveau(client, recap, bdd):
    """Le dossier est rebâti à chaque appel, mais l'IA n'a lu que celui qu'on lui a donné."""
    ia, moteur, _ = relier(client)
    d = ia("commencer_histoire", session=ecrire(client, recap, moteur))
    client.post("/api/evenements", json={"nom": "Fête"})
    client.post("/api/evenements/2/anecdotes", json={"texte": "Karim a dansé.", "personnes": []})
    client.put(f"/api/recaps/{recap}", json={"titre": "2026", "evenements": [1, 2]})
    assert ia("rendre_histoire", **{k: v for k, v in histoire(d).items() if k != "croiser"})["accepte"]
    assert client.get(f"/api/recaps/{recap}").json()["nouveau"] == {"anecdote": 1}


def test_histoire_refusee_trois_fois(client, recap):
    ia, moteur, _ = relier(client)
    d = ia("commencer_histoire", session=ecrire(client, recap, moteur))
    h = {k: v for k, v in histoire(d, texte="Karim est là.").items() if k != "croiser"}
    rendus = [ia("rendre_histoire", **h) for _ in range(3)]
    assert "utilise la variable" in str(rendus[0]["refuse"]) and "que_faire" in rendus[1] and "abandonnee" in rendus[2]
    ia("rendre_histoire", **h)
    assert ia.erreur


def test_mettre_en_scene_puis_dessiner(client, raconte):  # noqa: F811
    ia, moteur, _ = relier(client)
    d = ia("commencer_visuel", session=creer(client, raconte, moteur_id=moteur).json()["session"])
    assert "terminée" in ia("rendre_mise_en_scene", **mise_en_scene(d))["suite"]
    ia("rendre_mise_en_scene", **mise_en_scene(d))
    assert ia.erreur  # déjà rendue
    s = client.post(f"/api/visuels/{d['creation']}/decors", json={"moteur_id": moteur}).json()["session"]
    d = ia("commencer_visuel", session=s)
    ia("rendre_mise_en_scene", contrat="mettre_en_scene/1", creation=d["creation"], scenes=[])
    assert ia.erreur  # pas le bon travail
    assert ia("rendre_decors", contrat="decor/1", creation=d["creation"], dessins=[{"scene": "s1", "svg": '<svg><path d="M0 0L9 9"/></svg>'}])["accepte"]
    assert [x["dessine"] for x in client.get(f"/api/visuels/{d['creation']}").json()["scenes"]] == [True, False]


# ---- Ce qu'elle ne peut pas atteindre ----

def test_chacune_ses_sessions(client, recap):
    ia, moteur, _ = relier(client)
    autre, *_ = relier(client, "Une autre")
    s = ecrire(client, recap, moteur)
    d = ia("commencer_histoire", session=s)
    assert autre("voir_session")["sessions"] == []
    for outil, a in (("voir_session", {"session": s}), ("commencer_histoire", {"session": s}), ("croiser", {"creation": d["creation"], "demandes": []}),
                     ("rendre_histoire", {k: v for k, v in histoire(d).items() if k != "croiser"})):
        autre(outil, **a)
        assert autre.erreur, outil


def test_couper(client, recap, bdd):
    ia, moteur, id_ = relier(client)
    s = ecrire(client, recap, moteur)
    assert client.delete(f"/api/connexions/{id_}").status_code == 204
    assert ia.message("ping").status_code == 404
    assert bdd.execute("SELECT etat FROM session WHERE id = ?", (s,)).fetchone()[0] == "pause"
    assert moteur not in [m["id"] for m in client.get("/api/moteurs").json()]
    relier(client)  # le nom est de nouveau libre
    assert client.post("/api/connexions", json={"nom": "Mon IA"}).status_code == 409


def test_acces_expire(client, bdd):
    ia, *_ = relier(client, jours=1)
    assert ia.message("ping").status_code == 200
    bdd.execute("UPDATE connexion SET expire_le = datetime('now', '-1 second')")
    assert ia.message("ping").status_code == 404 and client.get("/api/connexions").json()["connexions"] == []


def test_jetons_jamais_en_clair(client, bdd):
    ia, *_ = relier(client)
    jeton = ia.chemin.removeprefix("/mcp/")
    assert jeton not in "\n".join(bdd.iterdump()) and jeton not in client.get("/api/connexions").text


# ---- L'adresse en ligne ----

@pytest.fixture
def dehors(client, tmp_path):
    with TestClient(creer_app_publique(tmp_path / "recap.db", tmp_path)) as c:
        yield c


def test_dehors_rien_d_autre_que_le_mcp_et_les_partages(client, dehors, photos):
    for chemin in ("/", "/api/etat", "/api/evenements", "/api/fichiers/1/apercu", "/docs", "/openapi.json", "/mcp/", "/r/x", "/r/../api/etat"):
        assert dehors.get(chemin).status_code == 404, chemin
    ia, *_ = relier(client)
    assert dehors.post(ia.chemin, json={"jsonrpc": "2.0", "id": 1, "method": "ping"}).status_code == 404  # accès réservé à cet ordinateur


def test_un_acces_en_ligne_ne_marche_que_dehors(client, dehors, bdd):
    _, jeton = connexions.relier(bdd, "En ligne", True, False, 7)
    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
    assert dehors.post(f"/mcp/{jeton}", json=ping).status_code == 200 and client.post(f"/mcp/{jeton}", json=ping).status_code == 404


@pytest.fixture
def cloudflared(tmp_path, monkeypatch):
    """Un faux tunnel : il annonce une adresse, puis attend."""
    faux = tmp_path / "cloudflared"
    faux.write_text(f"#!{sys.executable}\nimport sys, time\nprint('INF | https://essai-fictif.trycloudflare.com |', file=sys.stderr, flush=True)\ntime.sleep(60)\n")
    faux.chmod(faux.stat().st_mode | stat.S_IXUSR)
    monkeypatch.setattr(systeme, "trouver", lambda p: str(faux) if p == "cloudflared" else None)


@pytest.mark.skipif(sys.platform == "win32", reason="le faux tunnel est un script")
def test_ouvrir_partager_fermer(client, raconte, cloudflared):  # noqa: F811
    v = creer(client, raconte).json()["id"]
    assert client.post(f"/api/visuels/{v}/partages", json={}).status_code == 409  # rien n'est ouvert
    assert client.post("/api/connexions", json={"nom": "x", "en_ligne": True}).status_code == 409
    etat = client.post("/api/exterieur").json()
    assert etat["ouverte"] and etat["adresse"] == "https://essai-fictif.trycloudflare.com"
    ici = f"http://127.0.0.1:{etat['port']}"
    adresse = client.post(f"/api/visuels/{v}/partages", json={"jours": 1}).json()["adresse"]
    assert adresse.startswith(etat["adresse"] + "/r/")
    with urllib.request.urlopen(ici + adresse.removeprefix(etat["adresse"])) as r:
        assert "Une histoire simple" in r.read().decode() and r.headers["X-Robots-Tag"] == "noindex, nofollow"
    p, = client.get(f"/api/visuels/{v}/partages").json()["partages"]
    client.delete(f"/api/partages/{p['id']}")
    with pytest.raises(urllib.error.HTTPError, match="404"):
        urllib.request.urlopen(ici + adresse.removeprefix(etat["adresse"]))
    tunnel = client.app.state.exterieur._tunnel
    assert client.delete("/api/exterieur").status_code == 204
    assert tunnel.poll() is not None and not client.get("/api/connexions").json()["exterieur"]["ouverte"]
    with pytest.raises(OSError):
        urllib.request.urlopen(ici, timeout=2)


def test_adresse_a_soi(client, monkeypatch):
    monkeypatch.setattr(systeme, "trouver", lambda p: None)
    assert "cloudflared" in client.post("/api/exterieur").json()["detail"]
    for fausse in ("http://recap.exemple.fr", "recap.exemple.fr", "https://", "https://a:b@exemple.fr", "https://exemple.fr/?x=1"):
        assert client.put("/api/exterieur/adresse", json={"adresse": fausse}).status_code == 409, fausse
    client.put("/api/exterieur/adresse", json={"adresse": "https://recap.exemple.fr/"})
    assert client.post("/api/exterieur").json()["adresse"] == "https://recap.exemple.fr"
    assert client.post("/api/connexions", json={"nom": "En ligne", "en_ligne": True}).json()["adresse"].startswith("https://recap.exemple.fr/mcp/")
    client.put("/api/exterieur/adresse", json={"adresse": None})
    assert client.get("/api/connexions").json()["exterieur"] | {"port": None} == {
        "ouverte": False, "adresse": None, "port": None, "fixe": None, "tunnel_installe": False}


# ---- Le pont ----

def test_pont(client, dehors, bdd, monkeypatch):
    monkeypatch.setattr(systeme, "trouver", lambda p: None)
    client.put("/api/exterieur/adresse", json={"adresse": "https://recap.exemple.fr"})
    port = client.post("/api/exterieur").json()["port"]
    _, jeton = connexions.relier(bdd, "En ligne", True, False, 7)

    def relayer(adresse, *messages):
        sortie = io.BytesIO()
        pont.relayer(adresse, io.BytesIO(b"\n".join(json.dumps(m).encode() for m in messages)), sortie)
        return [json.loads(x) for x in sortie.getvalue().splitlines()]
    ping = {"jsonrpc": "2.0", "id": 7, "method": "ping"}
    notification = {"jsonrpc": "2.0", "method": "notifications/initialized"}
    assert relayer(f"http://127.0.0.1:{port}/mcp/{jeton}", notification, ping) == [{"jsonrpc": "2.0", "id": 7, "result": {}}]
    assert "n'existe plus" in relayer(f"http://127.0.0.1:{port}/mcp/faux", ping)[0]["error"]["message"]
    client.delete("/api/exterieur")
    assert "n'est pas ouvert" in relayer(f"http://127.0.0.1:{port}/mcp/{jeton}", ping, notification)[0]["error"]["message"]
    assert exterieur.lire_adresse(client.app.state.donnees)
