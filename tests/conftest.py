import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from recap import moteurs
from recap.entrees.serveur import creer_app
from recap.socle import base


@pytest.fixture
def client(tmp_path):
    """L'app sur une base neuve, avec un événement « Sortie »."""
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        c.post("/api/evenements", json={"nom": "Sortie"})
        yield c


@pytest.fixture
def bdd(client, tmp_path):
    """Un accès direct à la base de l'app."""
    c = base.connecter(tmp_path / "recap.db")
    yield c
    c.close()


def png(couleur="red", taille=(60, 40)) -> bytes:
    sortie = io.BytesIO()
    Image.new("RGB", taille, couleur).save(sortie, "PNG")
    return sortie.getvalue()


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
