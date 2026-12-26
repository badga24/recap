"""Lire et convertir un son ou une vidéo, avec le programme livré avec l'app."""
import subprocess

import imageio_ffmpeg

from recap.socle.systeme import SANS_FENETRE


def ffmpeg(*options: str, delai: int = 600) -> subprocess.CompletedProcess:
    return subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-nostdin", "-y", *options],
                          capture_output=True, timeout=delai, creationflags=SANS_FENETRE)
