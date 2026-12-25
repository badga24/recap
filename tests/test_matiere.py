import io
import struct

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from recap.entrees.serveur import creer_app
from recap.socle import base


@pytest.fixture
def client(tmp_path):
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        c.post("/api/evenements", json={"nom": "Sortie"})
        yield c


def photo(couleur="red", taille=(80, 40), format_="JPEG", date=None, decalage=None, orientation=None) -> bytes:
    im = Image.new("RGB", taille, couleur)
    exif = Image.Exif()
    if orientation:
        exif[0x0112] = orientation
    if date:
        exif.get_ifd(0x8769)[0x9003] = date
    if decalage:
        exif.get_ifd(0x8769)[0x9011] = decalage
    sortie = io.BytesIO()
    im.save(sortie, format_, exif=exif)
    return sortie.getvalue()


def bloc(type_: bytes, contenu: bytes) -> bytes:
    return struct.pack(">I4s", 8 + len(contenu), type_) + contenu


def video(marque=b"isom", creee=3_864_265_200, version=0) -> bytes:
    nombres = struct.pack(">4xIIII", creee, creee, 600, 1500) if version == 0 else (
        b"\x01" + struct.pack(">3xQQIQ", creee, creee, 600, 1500))
    return (bloc(b"ftyp", marque + bytes(4)) + bloc(b"mdat", b"x" * 50)
            + bloc(b"moov", bloc(b"free", b"") + bloc(b"mvhd", nombres)))


def deposer(client, contenu, nom="a.jpg", evenement=1):
    return client.post(f"/api/evenements/{evenement}/fichiers", params={"nom": nom}, content=contenu)


def fichiers(client):
    return client.get("/api/evenements/1").json()["fichiers"]


def sur_disque(dossier):
    return [f for d in ("fichiers", "attente") for f in (dossier / d).rglob("*") if f.is_file()]


def test_deposer_une_photo(client, tmp_path):
    contenu = photo(date="2026:06:14 09:05:00", decalage="+02:00")
    assert deposer(client, contenu, "porte.jpg").status_code == 201
    [f] = fichiers(client)
    assert (f["nom"], f["mime_type"], f["taille"]) == ("porte.jpg", "image/jpeg", len(contenu))
    assert f["pris_le"] == "2026-06-14T07:05:00Z"
    assert client.get(f"/api/fichiers/{f['id']}").content == contenu  # l'original n'est pas touché
    c = base.connecter(tmp_path / "recap.db")
    assert [tuple(e) for e in c.execute("SELECT fichier_id, type, ordre FROM extrait")] == [(f["id"], "image", 0)]
    c.close()


def test_doublon_signale_par_evenement(client, tmp_path):
    premier = deposer(client, photo())
    second = deposer(client, photo(), "copie.jpg")
    assert second.status_code == 200
    assert second.json() == {"id": premier.json()["id"], "doublon": True}
    assert len(fichiers(client)) == 1 and len(sur_disque(tmp_path)) == 1
    client.post("/api/evenements", json={"nom": "Autre"})
    assert deposer(client, photo(), evenement=2).status_code == 201


@pytest.mark.parametrize("date", [None, "0000:00:00 00:00:00", "hier"])
def test_photo_sans_date_valable(client, date):
    assert deposer(client, photo(date=date)).status_code == 201
    assert fichiers(client)[0]["pris_le"] is None


@pytest.mark.parametrize("contenu, nom, mime", [
    (photo(format_="PNG"), "a.jpg", "image/png"),  # le contenu décide, pas le nom
    (photo(format_="WEBP"), "a.webp", "image/webp"),
    (video(), "a.mp4", "video/mp4"),
    (video(b"qt  "), "a.mov", "video/quicktime"),
    (b"\x1a\x45\xdf\xa3" + b"x" * 20, "a.webm", "video/webm"),
    (b"%PDF-1.7 ...", "a.pdf", "application/pdf"),
    ("Séance du 14 juin".encode(), "a.txt", "text/plain"),
])
def test_formats_acceptes(client, contenu, nom, mime):
    assert deposer(client, contenu, nom).status_code == 201
    [f] = fichiers(client)
    assert f["mime_type"] == mime
    assert client.get(f"/api/fichiers/{f['id']}").headers["content-type"].startswith(mime)


@pytest.mark.parametrize("version", [0, 1])
def test_date_et_duree_d_une_video(client, version):
    deposer(client, video(version=version), "a.mp4")
    [f] = fichiers(client)
    assert (f["pris_le"], f["duree_ms"]) == ("2026-06-14T07:00:00Z", 2500)


def test_video_sans_horloge(client):
    deposer(client, video(creee=0), "a.mp4")
    assert fichiers(client)[0]["pris_le"] is None


@pytest.mark.parametrize("contenu, nom, mot", [
    (b"", "a.jpg", "vide"),
    (photo(taille=(400, 400))[:-200], "a.jpg", "abîmée"),
    (video()[:60], "a.mp4", "abîmée"),
    (bloc(b"ftyp", b"heic" + bytes(4)), "a.heic", "abîmée"),
    (b"<svg xmlns='http://www.w3.org/2000/svg'/>", "a.svg", "Format"),
    (b"MZ" + bytes(50), "a.exe", "Format"),
    ("été".encode("cp1252"), "a.txt", "UTF-8"),
])
def test_refus_explique_et_sans_trace(client, tmp_path, contenu, nom, mot):
    reponse = deposer(client, contenu, nom)
    assert reponse.status_code == 415 and mot in reponse.json()["detail"]
    assert fichiers(client) == [] and sur_disque(tmp_path) == []


def test_vignette_reduite_redressee_et_sans_metadonnees(client):
    id_ = deposer(client, photo(taille=(1600, 800), date="2026:06:14 09:05:00", orientation=6)).json()["id"]
    with Image.open(io.BytesIO(client.get(f"/api/fichiers/{id_}/vignette").content)) as im:
        assert im.size == (240, 480) and not im.getexif()


def test_couverture_d_un_evenement(client):
    couverture = lambda: client.get("/api/evenements").json()[0]["couverture"]
    assert couverture() is None
    client.post("/api/evenements/1/fichiers?nom=apres.jpg", content=photo("blue", date="2026:06:15 10:00:00"))
    avant = client.post("/api/evenements/1/fichiers?nom=avant.jpg", content=photo("red", date="2026:06:14 10:00:00")).json()["id"]
    assert couverture()["id"] == avant  # la première de l'événement, pas la première déposée
    assert client.get(f"/api/fichiers/{avant}/vignette?v={couverture()['marque']}").status_code == 200


def test_vignette_absente_pour_un_document(client):
    id_ = deposer(client, b"%PDF-1.7", "a.pdf").json()["id"]
    assert client.get(f"/api/fichiers/{id_}/vignette").status_code == 404


def test_supprimer(client, tmp_path):
    id_ = deposer(client, photo()).json()["id"]
    assert client.delete(f"/api/fichiers/{id_}").status_code == 204
    assert client.delete(f"/api/fichiers/{id_}").status_code == 404
    assert fichiers(client) == [] and sur_disque(tmp_path) == []


def test_evenement_inconnu(client, tmp_path):
    assert client.get("/api/evenements/9").status_code == 404
    assert deposer(client, photo(), evenement=9).status_code == 404
    assert sur_disque(tmp_path) == []


def test_un_autre_site_ne_depose_ni_n_affiche(client):
    ailleurs = {"Origin": "https://exemple.fr"}
    assert client.post("/api/evenements/1/fichiers?nom=a.jpg", content=photo(), headers=ailleurs).status_code == 403
    id_ = deposer(client, photo()).json()["id"]
    assert client.delete(f"/api/fichiers/{id_}", headers=ailleurs).status_code == 403
    assert client.get(f"/api/fichiers/{id_}").headers["cross-origin-resource-policy"] == "same-origin"


def test_depot_coupe_efface_au_demarrage(tmp_path):
    (tmp_path / "attente").mkdir()
    (tmp_path / "attente/reste").write_bytes(b"x")
    creer_app(tmp_path / "recap.db")
    assert sur_disque(tmp_path) == []
