"""Tirer d'un fichier ce qu'on peut analyser : des passages de texte, ou des images d'une vidéo."""
import logging
import re
import shutil
import sqlite3
import subprocess
from pathlib import Path

import imageio_ffmpeg
from pypdf import PdfReader

from recap.base import en_une_fois

_PASSAGE_MAX = 1200
_PASSAGES_MAX = 200
_IMAGES_MAX = 40
_PAS_MIN = 2.0  # secondes entre deux images d'une vidéo
_COTE_IMAGE = 1600
SANS_FENETRE = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # Windows : pas de terminal qui clignote


def ffmpeg(*options: str, delai: int = 600) -> subprocess.CompletedProcess:
    return subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-nostdin", "-y", *options],
                          capture_output=True, timeout=delai, creationflags=SANS_FENETRE)


def preparer(c: sqlite3.Connection, donnees: Path, fichier_id: int) -> int:
    """Crée les extraits d'un fichier qui n'en a pas encore. Rend leur nombre."""
    f = c.execute("SELECT id, chemin, mime_type, duree_ms FROM fichier WHERE id = ?", (fichier_id,)).fetchone()
    if not f or c.execute("SELECT 1 FROM extrait WHERE fichier_id = ?", (fichier_id,)).fetchone():
        return 0
    chemin = donnees / f["chemin"]
    try:
        if f["mime_type"].startswith("image/"):  # une photo est son propre extrait
            lignes = [("image", 0, None, None, None)]
        elif f["mime_type"].startswith("video/"):
            duree, images = _decouper(chemin, donnees, fichier_id, f["duree_ms"])
            if f["duree_ms"] is None and duree:
                c.execute("UPDATE fichier SET duree_ms = ? WHERE id = ?", (duree, fichier_id))
            lignes = [("image", i, ms, chemin_image, None) for i, (ms, chemin_image) in enumerate(images)]
        else:
            lignes = [("texte", i, None, None, t) for i, t in enumerate(passages(_texte(chemin, f["mime_type"])))]
    except Exception:  # un fichier étrange reste dans l'événement, simplement sans rien à relever
        logging.exception("Préparation impossible : fichier %s", fichier_id)
        return 0
    with en_une_fois(c):
        c.executemany("INSERT OR IGNORE INTO extrait(fichier_id, type, ordre, debut_ms, chemin, texte) VALUES (?, ?, ?, ?, ?, ?)",
                      [(fichier_id, *ligne) for ligne in lignes])
    return len(lignes)


def preparer_evenement(c: sqlite3.Connection, donnees: Path, evenement_id: int) -> None:
    """Pour les fichiers déposés avec une version plus ancienne de l'app."""
    for f in c.execute("""SELECT id FROM fichier WHERE evenement_id = ?
                          AND NOT EXISTS (SELECT 1 FROM extrait WHERE fichier_id = fichier.id)""", (evenement_id,)).fetchall():
        preparer(c, donnees, f["id"])


# ---- Textes ----

def _texte(chemin: Path, mime: str) -> str:
    if mime == "application/pdf":
        return "\n\n".join(page.extract_text() or "" for page in PdfReader(chemin).pages)
    return chemin.read_text(encoding="utf-8-sig")


def passages(texte: str) -> list[str]:
    """Des morceaux de quelques paragraphes, coupés entre deux phrases si un paragraphe est trop long."""
    morceaux = []
    for paragraphe in re.split(r"\n\s*\n", texte):
        paragraphe = paragraphe.strip()
        while len(paragraphe) > _PASSAGE_MAX:
            fins = [m.end() for m in re.finditer(r"[.!?…]\s|\n|\s", paragraphe[:_PASSAGE_MAX])]
            phrases = [m.end() for m in re.finditer(r"[.!?…]\s", paragraphe[:_PASSAGE_MAX])]
            coupe = (phrases or fins or [_PASSAGE_MAX])[-1]
            morceaux.append(paragraphe[:coupe].strip())
            paragraphe = paragraphe[coupe:].strip()
        if paragraphe:
            morceaux.append(paragraphe)
    rendus: list[str] = []
    for m in morceaux:
        if rendus and len(rendus[-1]) + len(m) + 2 <= _PASSAGE_MAX:
            rendus[-1] += f"\n\n{m}"
        else:
            rendus.append(m)
    return rendus[:_PASSAGES_MAX]


# ---- Vidéos ----

def _decouper(video: Path, donnees: Path, fichier_id: int, duree_ms: int | None) -> tuple[int | None, list[tuple[int, str]]]:
    """Des images régulières, prises sur les images clés : rapide, même pour une longue vidéo."""
    if duree_ms is None and (m := re.search(rb"Duration: (\d+):(\d+):(\d+)\.(\d+)", ffmpeg("-i", str(video)).stderr)):
        h, mn, s, cs = map(int, m.groups())
        duree_ms = ((h * 60 + mn) * 60 + s) * 1000 + cs * 10
    dossier = donnees / "extraits" / str(fichier_id)
    shutil.rmtree(dossier, ignore_errors=True)
    dossier.mkdir(parents=True)
    pas = max(_PAS_MIN, (duree_ms or 0) / 1000 / _IMAGES_MAX)
    r = ffmpeg("-skip_frame", "nokey", "-i", str(video), "-an", "-vf",
               f"select='isnan(prev_selected_t)+gte(t-prev_selected_t,{pas:.3f})',"
               f"scale='min({_COTE_IMAGE},iw)':'min({_COTE_IMAGE},ih)':force_original_aspect_ratio=decrease,showinfo",
               "-fps_mode", "vfr", "-frames:v", str(_IMAGES_MAX), "-q:v", "3", str(dossier / "%04d.jpg"))
    instants = [round(float(t) * 1000) for t in re.findall(rb"pts_time:\s*([\d.]+)", r.stderr)]
    images = sorted(dossier.glob("*.jpg"))
    if not images:
        shutil.rmtree(dossier, ignore_errors=True)
    return duree_ms, [(ms, f"extraits/{fichier_id}/{i.name}") for ms, i in zip(instants, images)]
