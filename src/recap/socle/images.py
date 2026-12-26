"""Lire une image, quel que soit son format, et la rendre réduite et sans métadonnées."""
import io
from pathlib import Path

import pi_heif
from PIL import Image, ImageOps

pi_heif.register_heif_opener()


def lire(chemin: Path, cote: int | None = None) -> Image.Image:
    """Redressée, en couleurs, sans transparence, et réduite pour tenir dans un carré de ce côté."""
    with Image.open(chemin) as im:
        if cote:
            im.draft("RGB", (cote * 2, cote * 2))  # JPEG : lecture réduite, bien plus rapide
        im = ImageOps.exif_transpose(im)
        if cote:
            im.thumbnail((cote, cote))
        if im.mode != "RGB":
            im = im.convert("RGBA")
            fond = Image.new("RGB", im.size, "white")
            fond.paste(im, mask=im.getchannel("A"))
            im = fond
        im.load()
        return im


def en_jpeg(im: Image.Image, qualite: int = 80) -> bytes:
    sortie = io.BytesIO()
    im.info.clear()  # ni lieu, ni date, ni appareil
    im.save(sortie, "JPEG", quality=qualite, exif=b"")
    return sortie.getvalue()


def dimensions(chemin: Path) -> tuple[int, int]:
    """Largeur et hauteur une fois l'image redressée, sans la décoder."""
    with Image.open(chemin) as im:
        l, h = im.size
        return (h, l) if im.getexif().get(0x0112, 1) in (5, 6, 7, 8) else (l, h)
