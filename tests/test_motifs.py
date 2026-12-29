"""Les motifs d'une signature : dessinés une fois, portés par tous ses nouveaux récaps."""
import json

import pytest
from conftest import KARIM
from test_connexions import relier
from test_scenes import ouvrir  # noqa: F401
from test_visuels import MARQUE, ROLES, creer, donnees_de, raconte  # noqa: F401

from recap.communs.contrat import ReponseRefusee
from recap.domaines.visuels import contrat, marques, motifs, page
from recap.moteurs import ErreurMoteur

VOULUS = "Des feuilles de vigne et les boules de pétanque de Karim"


def svg(n: int) -> str:
    return f'<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="{n}" fill="accent"/></svg>'


def rendu(*svgs, nom="Boule"):
    return lambda d: {"contrat": "motifs/1", "session": d["session"], "motifs": [{"nom": nom, "svg": s} for s in svgs]}


@pytest.fixture
def signature(client):
    return client.post("/api/marques", json={"nom": "La mienne", "univers": "Le jardin de Karim", "reglages": {"decors": "formes"}}).json()["id"]


def lire(client, id_) -> dict:
    return next(m for m in client.get("/api/marques").json()["marques"] if m["id"] == id_)


def dessiner(client, id_, moteur=5, **reste):
    r = client.post(f"/api/marques/{id_}/motifs", json={"voulus": VOULUS, "moteur_id": moteur} | reste)
    if r.status_code == 201:
        client.app.state.ouvriers.attendre(r.json()["session"], 20)
    return r


def session(client, id_) -> dict:
    return next(s for s in client.get("/api/sessions").json() if s["id"] == id_)


def test_motifs_verifies():
    r = lambda *svgs: rendu(*svgs)({"session": 3})
    bons = motifs.verifier(3, r(svg(10), "raté", svg(10), svg(20), '<svg><script>x()</script></svg>'))
    assert len(bons) == 2 and all("var(--accent)" in m["svg"] for m in bons)  # ni raté, ni doublon
    assert len(motifs.verifier(3, r(*map(svg, range(1, 20))))) == marques.MOTIFS_MAX
    for mauvaise in (r("raté"), r(), {**r(svg(1)), "session": 4}, {"contrat": "motifs/1", "session": 3, "motifs": "x"}):
        with pytest.raises(ReponseRefusee):
            motifs.verifier(3, mauvaise)


def test_dessiner_puis_retoucher(client, recap, conteur, signature):
    conteur.appels.clear()
    conteur.prevues = [rendu("raté"), rendu(svg(10), svg(20), svg(30), nom="Boule de {p1}")]
    s = dessiner(client, signature).json()["session"]
    premier, second = conteur.appels  # un seul dessin, même si plusieurs fils avancent
    assert "Karim" not in premier.texte and "{p1}" in premier.demande["motifs_voulus"] and "{p1}" in premier.demande["univers"]
    assert premier.demande["genre"] == "aplats" and "Le motif 1" in second.texte
    assert (session(client, s)["etat"], session(client, s)["guide_id"]) == ("terminee", signature)
    m = lire(client, signature)
    assert [x["nom"] for x in m["motifs"]] == ["Boule de Karim"] * 3 and m["motifs_voulus"] == VOULUS

    # Enregistrer la page ne les perd pas, une copie les garde, et l'aperçu les montre.
    assert client.put(f"/api/marques/{signature}", json={"nom": "Renommée", "motifs": []}).status_code == 204
    assert lire(client, signature)["motifs"] == m["motifs"]
    copie = client.post("/api/marques", json={"nom": "Copie", "motifs_de": signature}).json()["id"]
    assert lire(client, copie)["motifs"] == m["motifs"]
    exemple = lambda **x: donnees_de(client.post("/api/marques/exemple", json={"style": "formes", "reglages": {}, "roles": ROLES} | x).text)["marque"]["motifs"]
    assert exemple(marque_id=signature) == [x["svg"] for x in m["motifs"]] and exemple() == []

    assert client.delete(f"/api/marques/{signature}/motifs/{m['motifs'][1]['id']}").status_code == 204
    assert lire(client, signature)["motifs"] == [m["motifs"][0], m["motifs"][2]]
    assert client.delete(f"/api/marques/{signature}/motifs").status_code == 204
    assert lire(client, signature)["motifs"] == [] and lire(client, signature)["motifs_voulus"] == VOULUS
    assert lire(client, copie)["motifs"] == m["motifs"]


def test_un_recap_garde_les_siens(client, raconte, conteur, signature):  # noqa: F811
    page = lambda v: donnees_de(client.get(f"/api/visuels/{v}/page").text)["marque"]["motifs"]
    sans = creer(client, raconte, "La mienne").json()["id"]
    conteur.prevues = [rendu(svg(10))]
    dessiner(client, signature)
    avec = creer(client, raconte, "La mienne").json()["id"]
    client.delete(f"/api/marques/{signature}/motifs")
    assert page(sans) == [] and len(page(avec)) == 1


def test_visuel_d_avant_les_motifs(client, raconte, bdd):  # noqa: F811
    v = creer(client, raconte).json()["id"]
    contenu = json.loads(bdd.execute("SELECT contenu FROM creation WHERE id = ?", (v,)).fetchone()[0])
    del contenu["marque"]["motifs"]
    ancien = bdd.execute("""INSERT INTO creation(recap_id, type, personne_id, version, contenu) VALUES (?, 'visuel', ?, 9, ?)""",
                         (raconte, KARIM, json.dumps(contenu))).lastrowid
    assert donnees_de(client.get(f"/api/visuels/{ancien}/page").text)["marque"]["motifs"] == []


def test_aucun_motif_utilisable(client, conteur, signature):
    conteur.prevues = [rendu(svg(10))]
    dessiner(client, signature)
    avant = lire(client, signature)["motifs"]
    conteur.prevues = [rendu("raté")] * 3
    s = dessiner(client, signature).json()["session"]
    assert session(client, s)["etat"] == "pause" and "Aucun motif" in session(client, s)["erreur"]
    assert lire(client, signature)["motifs"] == avant and dessiner(client, signature).status_code == 409
    conteur.prevues = [ErreurMoteur("Panne"), rendu(svg(20))]  # il reprend, malgré une panne
    assert client.post(f"/api/sessions/{s}/reprendre").status_code == 204
    client.app.state.ouvriers.attendre(s, 20)
    assert session(client, s)["etat"] == "terminee" and lire(client, signature)["motifs"] != avant


def test_seulement_dans_sa_signature(client, conteur, signature):
    fournie = client.get("/api/marques").json()["marques"][0]["id"]
    assert dessiner(client, fournie).status_code == 409 and dessiner(client, 999).status_code == 404
    assert dessiner(client, signature, voulus=" ").status_code == 422
    assert client.delete(f"/api/marques/{fournie}/motifs").status_code == 204 and conteur.appels == []


def test_par_une_ia_reliee(client, signature):
    ia, moteur, _ = relier(client)
    s = dessiner(client, signature, moteur).json()["session"]
    assert "commencer_motifs" in ia("voir_session", session=s)["sessions"][0]["que_faire"]
    d = ia("commencer_motifs", session=s)
    assert d["contrat"] == "motifs/1" and d["motifs_voulus"] == VOULUS
    assert "que_faire" in ia("rendre_motifs", **rendu("raté")(d))
    assert ia("rendre_motifs", **rendu(svg(10))(d))["accepte"]
    assert len(lire(client, signature)["motifs"]) == 1 and session(client, s)["etat"] == "terminee"
    ia("rendre_motifs", **rendu(svg(20))(d))
    assert ia.erreur  # déjà rendus

    s = dessiner(client, signature, moteur).json()["session"]
    rendus = [ia("rendre_motifs", **rendu("raté")({"session": s})) for _ in range(3)]
    assert "que_faire" in rendus[1] and "abandonnee" in rendus[2] and session(client, s)["etat"] == "pause"


def test_signature_supprimee_en_route(client, signature):
    ia, moteur, _ = relier(client)
    s = dessiner(client, signature, moteur).json()["session"]
    client.delete(f"/api/guides/{signature}")
    ia("rendre_motifs", **rendu(svg(10))({"session": s}))
    assert ia.erreur and session(client, s)["etat"] == "en_cours"


@pytest.mark.parametrize("decors, combien", [("formes", 3), ("dessins", 2), ("aucun", 0)])
def test_le_lecteur_les_montre(ouvrir, decors, combien):  # noqa: F811
    """Dans la page que filme la vidéo : à la place des formes, et jamais les mêmes tant qu'il en reste d'autres."""
    marque = {**MARQUE, "reglages": {**MARQUE["reglages"], "decors": decors}, "motifs": [contrat.nettoyer_svg(svg(n)) for n in (10, 20, 30, 40)]}
    html = page.exemple(marque, "titres").replace('"export": false', '"export": true')
    vus = ouvrir(html).calculer("[...document.querySelectorAll('.decor > svg')].map((s) => s.querySelector('circle')?.getAttribute('r') ?? 'forme')")
    assert len(vus) == len(set(vus)) == combien and set(vus) <= {"10", "20", "30", "40"}
