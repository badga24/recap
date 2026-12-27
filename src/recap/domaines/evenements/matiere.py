"""Le dépôt : reconnaître un fichier, le ranger, repérer les doublons."""
import hashlib
import os
import shutil
import sqlite3
import struct
import tempfile
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import BinaryIO

from PIL import Image

from recap.communs import preparation
from recap.socle import images

EXTENSIONS = {
    "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
    "image/heic": ".heic",
    "video/mp4": ".mp4", "video/quicktime": ".mov", "video/webm": ".webm",
    "application/pdf": ".pdf", "text/plain": ".txt",
}
_IMAGES = {"JPEG": "image/jpeg", "MPO": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp",
           "HEIF": "image/heic"}
_MARQUES_HEIC = {b"heic", b"heix", b"heim", b"heis", b"hevc", b"mif1", b"msf1"}
_TEXTE_MAX = 5_000_000
_COTE_VIGNETTE = 480


class FichierRefuse(Exception):
    """Le message est montré tel quel au créateur."""


@dataclass(frozen=True)
class Apercu:
    mime_type: str
    pris_le: str | None = None
    duree_ms: int | None = None


# ---- Reconnaître : d'après le contenu, l'extension peut mentir ----

def reconnaitre(chemin: Path, nom: str) -> Apercu:
    with chemin.open("rb") as f:
        tete = f.read(16)
        if not tete:
            raise FichierRefuse("Ce fichier est vide.")
        if tete[4:8] == b"ftyp" and tete[8:12] in _MARQUES_HEIC:
            return _image(chemin)
        if tete[4:8] == b"ftyp":
            return _video_mp4(f, tete[8:12])
    if tete.startswith(b"\x1a\x45\xdf\xa3"):
        return Apercu("video/webm") if nom.lower().endswith(".webm") else _inconnu()
    if tete.startswith(b"%PDF-"):
        return Apercu("application/pdf")
    if tete.startswith((b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n")) or (tete[:4], tete[8:12]) == (b"RIFF", b"WEBP"):
        return _image(chemin)
    if nom.lower().endswith((".txt", ".md")):
        return _texte(chemin)
    return _inconnu()


def _inconnu() -> Apercu:
    raise FichierRefuse("Format non pris en charge. Dépose des JPEG, PNG, WebP, HEIC, MP4, MOV, WebM, PDF ou TXT.")


def _image(chemin: Path) -> Apercu:
    try:
        with Image.open(chemin, formats=("JPEG", "PNG", "WEBP", "HEIF")) as im:
            im.load()  # une image coupée en route ne se voit qu'en la lisant en entier
            exif = im.getexif().get_ifd(0x8769)
            return Apercu(_IMAGES[im.format], _date_photo(exif.get(0x9003), exif.get(0x9011)))
    except (OSError, ValueError, SyntaxError, struct.error, Image.DecompressionBombError) as e:
        raise FichierRefuse("Cette image est abîmée ou trop grande.") from e


def _date_photo(date: object, decalage: object) -> str | None:
    """Sans décalage dans la photo, on suppose l'heure de cet ordinateur."""
    try:
        prise = datetime.strptime(str(date).strip("\0 "), "%Y:%m:%d %H:%M:%S")
        try:
            prise = datetime.strptime(f"{prise:%Y-%m-%d %H:%M:%S} {str(decalage).strip(chr(0) + ' ')}",
                                      "%Y-%m-%d %H:%M:%S %z")
        except ValueError:
            pass
        return _en_utc(prise)
    except (ValueError, OverflowError, OSError):
        return None


def _en_utc(d: datetime) -> str:
    return d.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _video_mp4(f: BinaryIO, marque: bytes) -> Apercu:
    if marque.startswith((b"M4A", b"avif", b"avis")):
        _inconnu()
    try:
        fin = f.seek(0, os.SEEK_END)
        debut_moov, fin_moov = next((d, b) for t, d, b in _boites(f, 0, fin) if t == b"moov")
        debut_mvhd = next(d for t, d, _ in _boites(f, debut_moov, fin_moov) if t == b"mvhd")
        f.seek(debut_mvhd)
        format_ = ">4xQQIQ" if f.read(1) == b"\x01" else ">4xIIII"
        f.seek(debut_mvhd)
        creee, _, echelle, duree = struct.unpack(format_, f.read(struct.calcsize(format_)))
    except (StopIteration, struct.error) as e:
        raise FichierRefuse("Cette vidéo est abîmée ou incomplète.") from e
    try:
        date = datetime(1904, 1, 1, tzinfo=UTC) + timedelta(seconds=creee)
    except OverflowError:
        date = None
    return Apercu("video/quicktime" if marque == b"qt  " else "video/mp4",
                  _en_utc(date) if date and date.year >= 1990 else None,  # 1904 ou 1970 = horloge non réglée
                  duree * 1000 // echelle if echelle else None)


def _boites(f: BinaryIO, debut: int, fin: int) -> Iterator[tuple[bytes, int, int]]:
    """Les blocs d'un MP4 : type, début du contenu, fin."""
    while debut + 8 <= fin:
        f.seek(debut)
        taille, type_ = struct.unpack(">I4s", f.read(8))
        if taille == 1:
            [taille] = struct.unpack(">Q", f.read(8))
        elif taille == 0:
            taille = fin - debut
        contenu = f.tell()
        if debut + taille < contenu or debut + taille > fin:
            return
        yield type_, contenu, debut + taille
        debut += taille


def _texte(chemin: Path) -> Apercu:
    if chemin.stat().st_size > _TEXTE_MAX:
        raise FichierRefuse("Ce texte est trop long.")
    try:
        texte = chemin.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError as e:
        raise FichierRefuse("Ce texte est illisible. Enregistre-le en UTF-8.") from e
    if "\0" in texte or not texte.strip():
        raise FichierRefuse("Ce fichier ne contient pas de texte.")
    return Apercu("text/plain")


# ---- Ranger ----

def vider_attente(donnees: Path) -> None:
    """Efface les dépôts coupés par un arrêt de l'app."""
    for f in (donnees / "attente").glob("*"):
        f.unlink(missing_ok=True)


async def recevoir(morceaux: AsyncIterator[bytes], donnees: Path) -> tuple[Path, str]:
    """Écrit le fichier à part, au fil de l'eau. Rend son chemin et son empreinte."""
    attente = donnees / "attente"
    attente.mkdir(parents=True, exist_ok=True)
    empreinte = hashlib.sha256()
    with tempfile.NamedTemporaryFile(dir=attente, delete=False) as f:
        chemin = Path(f.name)
        try:
            async for m in morceaux:
                empreinte.update(m)
                f.write(m)
        except BaseException:
            f.close()
            chemin.unlink(missing_ok=True)
            raise
    return chemin, empreinte.hexdigest()


def ranger(c: sqlite3.Connection, donnees: Path, evenement_id: int, recu: Path, empreinte: str,
           nom: str) -> tuple[int, bool]:
    """Enregistre un fichier reçu. Rend son numéro, et s'il était déjà là."""
    try:
        if deja := _deja_la(c, evenement_id, empreinte):
            return deja, True
        apercu = reconnaitre(recu, nom)
        chemin = f"fichiers/{evenement_id}/{empreinte}{EXTENSIONS[apercu.mime_type]}"
        cible = donnees / chemin
        cible.parent.mkdir(parents=True, exist_ok=True)
        c.execute("BEGIN IMMEDIATE")
        try:
            if deja := _deja_la(c, evenement_id, empreinte):  # arrivé pendant la lecture
                c.execute("ROLLBACK")
                return deja, True
            id_ = c.execute(
                """INSERT INTO fichier(evenement_id, chemin, mime_type, taille, nom_origine, empreinte, pris_le, duree_ms)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (evenement_id, chemin, apercu.mime_type, recu.stat().st_size, nom, empreinte,
                 apercu.pris_le, apercu.duree_ms)).lastrowid
            os.replace(recu, cible)
            c.execute("COMMIT")
        except BaseException:
            if c.in_transaction:
                c.execute("ROLLBACK")
            raise
        preparation.preparer(c, donnees, id_)
        return id_, False
    finally:
        recu.unlink(missing_ok=True)


def _deja_la(c: sqlite3.Connection, evenement_id: int, empreinte: str) -> int | None:
    ligne = c.execute("SELECT id FROM fichier WHERE evenement_id = ? AND empreinte = ?",
                      (evenement_id, empreinte)).fetchone()
    return ligne and ligne["id"]


def supprimer(c: sqlite3.Connection, donnees: Path, fichier_id: int) -> bool:
    ligne = c.execute("DELETE FROM fichier WHERE id = ? RETURNING chemin", (fichier_id,)).fetchall()
    for f in ligne:
        (donnees / f["chemin"]).unlink(missing_ok=True)
        shutil.rmtree(donnees / "extraits" / str(fichier_id), ignore_errors=True)
    return bool(ligne)


def supprimer_evenement(c: sqlite3.Connection, donnees: Path, evenement_id: int) -> bool:
    """Ses fichiers partent avec. Les personnes restent, et les anecdotes qui en concernent une."""
    fichiers = [f["id"] for f in c.execute("SELECT id FROM fichier WHERE evenement_id = ?", (evenement_id,))]
    if not c.execute("DELETE FROM evenement WHERE id = ?", (evenement_id,)).rowcount:
        return False
    shutil.rmtree(donnees / "fichiers" / str(evenement_id), ignore_errors=True)
    for f in fichiers:
        shutil.rmtree(donnees / "extraits" / str(f), ignore_errors=True)
    return True


def forme(chemin: Path, empreinte: str) -> float | None:
    """Largeur sur hauteur, pour montrer l'image en entier sans attendre qu'elle soit lue."""
    try:
        return _forme(chemin, empreinte)
    except (OSError, ValueError, SyntaxError):  # disparue ou abîmée : elle garde une forme par défaut
        return None


@lru_cache(maxsize=20_000)
def _forme(chemin: Path, empreinte: str) -> float:  # l'empreinte : un numéro, donc un chemin, peut resservir
    largeur, hauteur = images.dimensions(chemin)
    return round(largeur / hauteur, 4)


def vignette(chemin: Path) -> bytes:
    return images.en_jpeg(images.lire(chemin, _COTE_VIGNETTE))
