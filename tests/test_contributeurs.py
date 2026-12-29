"""La liste des contributeurs, tenue à la main, et leurs photos."""
import importlib.util
import io
import json
import re
from datetime import date
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parents[1]
LISTE = json.loads((RACINE / "contributeurs/liste.json").read_text(encoding="utf-8"))

_spec = importlib.util.spec_from_file_location("photos_contributeurs", RACINE / "scripts/photos_contributeurs.py")
photos = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(photos)


def image(couleur, taille=(400, 300), format="PNG", **reste) -> bytes:
    sortie = io.BytesIO()
    Image.new("RGB", taille, couleur).save(sortie, format, **reste)
    return sortie.getvalue()


def test_chaque_contributeur_est_bien_rempli():
    for c in LISTE:
        assert {"nom", "github", "depuis"} <= set(c) <= {"nom", "github", "depuis", "linkedin"}, c
        assert c["nom"].strip() and re.fullmatch(r"[A-Za-z0-9-]+", c["github"]), c
        assert date.fromisoformat(c["depuis"]).isoformat() == c["depuis"], c
        assert c.get("linkedin", "https://www.linkedin.com/in/").startswith("https://www.linkedin.com/in/"), c
    comptes = [c["github"].lower() for c in LISTE]
    assert len(set(comptes)) == len(comptes)


def test_une_seule_personne_est_a_l_origine_du_projet():
    dates = [c["depuis"] for c in LISTE]
    assert dates.count(min(dates)) == 1


def test_chaque_photo_est_prete_et_a_son_contributeur():
    """Sinon : python scripts/photos_contributeurs.py"""
    trouvees = list((RACINE / "contributeurs/photos").iterdir())
    assert {f.name for f in trouvees} == {f"{c['github']}.jpg" for c in LISTE}
    assert all(photos.prete(f) for f in trouvees)


def test_la_photo_deposee_passe_avant_celle_de_github(tmp_path):
    (tmp_path / "photos").mkdir()
    (tmp_path / "liste.json").write_text(json.dumps([{"nom": "Léa", "github": "lea"}, {"nom": "Karim", "github": "karim"}]), encoding="utf-8")
    lieu = Image.Exif()
    lieu[0x010F] = "Appareil de Léa"
    (tmp_path / "photos/lea.jpeg").write_bytes(image("red", format="JPEG", exif=lieu))
    demandes = []

    def github(compte):
        demandes.append(compte)
        return image("blue")

    assert len(photos.completer(tmp_path, github)) == 2 and demandes == ["karim"]
    assert sorted(f.name for f in (tmp_path / "photos").iterdir()) == ["karim.jpg", "lea.jpg"]
    rouge, _, bleu = Image.open(tmp_path / "photos/lea.jpg").getpixel((90, 90))
    assert rouge > 200 and bleu < 50 and photos.prete(tmp_path / "photos/lea.jpg")
    assert photos.completer(tmp_path, github) == [] and demandes == ["karim"]
