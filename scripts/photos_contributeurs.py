"""Prépare les photos des contributeurs de contributeurs/liste.json.

    python scripts/photos_contributeurs.py

Une photo déposée dans contributeurs/photos/, au nom du compte GitHub, est gardée : elle est mise au carré,
en petit, et sans ses informations cachées (lieu, appareil). Sans photo déposée, c'est celle du compte GitHub.
"""
import io
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

DOSSIER = Path(__file__).resolve().parents[1] / "contributeurs"
COTE = 192


def deposees(photos: Path, github: str) -> list[Path]:
    return sorted(f for f in photos.iterdir() if f.stem == github)


def prete(photo: Path) -> bool:
    if photo.suffix != ".jpg":
        return False
    with Image.open(photo) as image:
        return image.format == "JPEG" and image.size == (COTE, COTE) and not image.getexif()


def preparer(octets: bytes) -> bytes:
    with Image.open(io.BytesIO(octets)) as image:
        carree = ImageOps.fit(ImageOps.exif_transpose(image).convert("RGB"), (COTE, COTE))
    # Une image neuve : rien de l'ancienne ne suit, à part ses couleurs.
    neuve = Image.new("RGB", carree.size)
    neuve.paste(carree)
    sortie = io.BytesIO()
    neuve.save(sortie, "JPEG", quality=88)
    return sortie.getvalue()


def telecharger(github: str) -> bytes:
    with urllib.request.urlopen(f"https://github.com/{github}.png?size={COTE}", timeout=20) as reponse:
        return reponse.read()


def completer(dossier: Path, telecharger=telecharger) -> list[str]:
    """Ce qui a été fait, une ligne par photo changée."""
    photos, fait = dossier / "photos", []
    photos.mkdir(exist_ok=True)
    for c in json.loads((dossier / "liste.json").read_text(encoding="utf-8")):
        github, trouvees = c["github"], deposees(photos, c["github"])
        if len(trouvees) > 1:
            sys.exit(f"{c['nom']} a plusieurs photos : {', '.join(f.name for f in trouvees)}. Gardes-en une.")
        if trouvees and prete(trouvees[0]):
            continue
        octets = preparer(trouvees[0].read_bytes() if trouvees else telecharger(github))
        for ancienne in trouvees:
            ancienne.unlink()
        (photos / f"{github}.jpg").write_bytes(octets)
        fait.append(f"{c['nom']} : photo {'déposée, préparée' if trouvees else 'du compte GitHub'}")
    return fait


if __name__ == "__main__":
    print("\n".join(completer(DOSSIER)) or "Toutes les photos sont prêtes.")
