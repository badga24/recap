import base64
import io

import pytest
from conftest import png
from PIL import Image

from recap import preparation

# 64 x 48, tout rouge : l'app sait lire ce format, pas l'écrire.
ROUGE_HEIC = (
    "AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAX1tZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAA"
    "AAAERAAAEAAQAAAAABoQABAAAAAAAAABsAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA/WlwcnAA"
    "AADdaXBjbwAAAHZodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQAqQgEBA3AAAAMAkA"
    "AAAwAAAwAeoCCBBZbq5Ka5uAhoMCAAAAMDIAAAAwAhYgABAAZEAcFzwIkAAAATY29scm5jbHgAAQANAAaAAAAAFGlzcGUAAAAAAAAAQAAAAEAA"
    "AAAoY2xhcAAAAEAAAAABAAAAMAAAAAEAAAAAAAAAAv////AAAAACAAAAEHBpeGkAAAAAAwgICAAAABhpcG1hAAAAAAAAAAEAAQWBAgMFhAAAAC"
    "NtZGF0AAAAFygBrxmA70mlv//ihh/5rWv+v61pj5uA")


@pytest.fixture
def video(tmp_path):
    """Six secondes de rouge puis de bleu, une image clé par seconde."""
    chemin = tmp_path / "essai.mp4"
    r = preparation.ffmpeg("-f", "lavfi", "-i", "color=red:s=320x180:r=10:d=3", "-f", "lavfi", "-i", "color=blue:s=320x180:r=10:d=3",
                           "-filter_complex", "[0][1]concat", "-c:v", "libx264", "-g", "10", "-pix_fmt", "yuv420p", str(chemin))
    assert r.returncode == 0, r.stderr
    return chemin.read_bytes()


def deposer(client, nom, contenu):
    r = client.post("/api/evenements/1/fichiers", params={"nom": nom}, content=contenu)
    assert r.status_code == 201, r.json()
    return r.json()["id"]


def test_une_video_donne_des_images(client, bdd, tmp_path, video):
    id_ = deposer(client, "a.mp4", video)
    extraits = client.get("/api/evenements/1/extraits").json()
    assert [e["debut_ms"] for e in extraits] == [0, 2000, 4000]
    couleurs = []
    for e in extraits:
        with Image.open(io.BytesIO(client.get(f"/api/extraits/{e['id']}/image").content)) as im:
            r, _, b = im.getpixel((160, 90))
            couleurs.append("rouge" if r > b else "bleu")
    assert couleurs == ["rouge", "rouge", "bleu"]
    assert client.get(f"/api/fichiers/{id_}/vignette").status_code == 200
    assert client.delete(f"/api/fichiers/{id_}").status_code == 204
    assert not (tmp_path / f"extraits/{id_}").exists()


def test_un_texte_donne_des_passages(client):
    deposer(client, "a.txt", ("Karim propose. " * 100 + "\n\nFin.").encode())
    ids = [e["id"] for e in client.get("/api/evenements/1/extraits").json()]
    textes = [client.get(f"/api/extraits/{i}").json()["texte"] for i in ids]
    assert len(textes) == 2 and all(len(t) <= 1200 and t.endswith(".") for t in textes)


def test_un_pdf_illisible_reste_sans_extrait(client):
    deposer(client, "a.pdf", b"%PDF-1.7 abime")
    [f] = client.get("/api/evenements/1").json()["fichiers"]
    assert f["extraits"] == [] and client.get("/api/evenements/1/extraits").json() == []


def test_heic(client):
    id_ = deposer(client, "a.heic", base64.b64decode(ROUGE_HEIC))
    [f] = client.get("/api/evenements/1").json()["fichiers"]
    assert f["mime_type"] == "image/heic"
    with Image.open(io.BytesIO(client.get(f"/api/fichiers/{id_}/vignette").content)) as im:
        assert im.size == (64, 48) and im.getpixel((30, 20))[0] > 200


def test_supprimer_un_evenement(client, bdd, tmp_path):
    lea = client.post("/api/evenements/1/participants", json={"prenom": "Léa"}).json()["id"]
    deposer(client, "a.png", png())
    client.post("/api/evenements/1/anecdotes", json={"texte": "Sur Léa", "personnes": [lea]})
    client.post("/api/evenements/1/anecdotes", json={"texte": "Sur personne"})
    assert client.get("/api/evenements/1/perte").json() == {"fichiers": 1, "liens": 0, "histoires": 0}
    assert client.delete("/api/evenements/1").status_code == 204
    assert client.get("/api/evenements/1").status_code == 404
    assert not list((tmp_path / "fichiers").rglob("*.png"))
    assert [a["texte"] for a in client.get(f"/api/personnes/{lea}").json()["anecdotes"]] == ["Sur Léa"]


def test_consignes_et_album(client):
    lea = client.post("/api/evenements/1/participants", json={"prenom": "Léa"}).json()["id"]
    r = client.post("/api/evenements/1/consignes", json={"type": "eviter", "texte": "Son retard", "personne_id": lea})
    assert r.status_code == 201
    [x] = client.get("/api/evenements/1").json()["consignes"]
    assert (x["texte"], x["personne_id"]) == ("Son retard", lea)
    assert client.delete(f"/api/consignes/{x['id']}").status_code == 204
    assert client.delete(f"/api/consignes/{x['id']}").status_code == 404
    photo = deposer(client, "a.png", png())
    client.put(f"/api/extraits/1/personnes/{lea}")
    assert [f["id"] for f in client.get(f"/api/personnes/{lea}").json()["album"]] == [photo]
    assert client.put("/api/evenements/1", json={"nom": "Autre", "debut": "2026-06-14"}).status_code == 204
    assert client.get("/api/evenements/1").json()["nom"] == "Autre"
