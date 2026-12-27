"""Les musiques : quelques morceaux composés pour l'app, et ceux que le créateur ajoute."""
import hashlib
import re
import tempfile
from pathlib import Path

from recap.communs.erreurs import Introuvable
from recap.socle.chemins import ressource
from recap.socle.ffmpeg import ffmpeg

_FOURNIES = "lecteur/musiques"
_NOMS = {"coin-du-feu": "Coin du feu, à la guitare", "derniere-page": "Dernière page, au piano", "grande-tablee": "Grande tablée, au ukulélé"}
_TEMPOS = {"coin-du-feu": 84, "derniere-page": 72, "grande-tablee": 116}  # ceux de scripts/composer.py
TAILLE_MAX = 60 * 1024 * 1024


class MusiqueRefusee(Exception):
    """Le message est montré tel quel au créateur."""


def lister(donnees: Path) -> list[dict]:
    """Le nom d'un morceau ajouté est dans celui de son fichier : « 3fa9c2d1-Notre chanson.m4a »."""
    fournies = [{"id": f"app:{p.stem}", "nom": _NOMS.get(p.stem, p.stem), "fournie": True}
                for p in sorted(ressource(_FOURNIES).glob("*.m4a"))]
    ajoutees = [{"id": f"moi:{p.stem[:12]}", "nom": p.stem[13:], "fournie": False} for p in sorted((donnees / "musiques").glob("*.m4a"))]
    return fournies + ajoutees


def tempo(id_: str | None) -> int | None:
    """Battements par minute d'un morceau fourni : les plans changent dessus. Inconnu pour un morceau ajouté."""
    genre, _, nom = (id_ or "").partition(":")
    return _TEMPOS.get(nom) if genre == "app" else None


def chemin(donnees: Path, id_: str) -> Path:
    genre, _, nom = id_.partition(":")
    if genre == "app" and re.fullmatch(r"[\w-]+", nom) and (p := ressource(f"{_FOURNIES}/{nom}.m4a")).is_file():
        return p
    if genre == "moi" and re.fullmatch(r"[0-9a-f]{12}", nom):
        for p in (donnees / "musiques").glob(f"{nom}-*.m4a"):
            return p
    raise Introuvable("Cette musique n'existe plus.")


def ajouter(donnees: Path, nom: str, contenu: bytes) -> str:
    """Convertie en AAC, sans ses métadonnées : la page reste légère et se lit partout."""
    if len(contenu) > TAILLE_MAX:
        raise MusiqueRefusee("Ce morceau est trop lourd : 60 Mo au plus.")
    empreinte = hashlib.sha256(contenu).hexdigest()[:12]
    propre = re.sub(r"[^\w\s'’().-]", "", Path(nom).stem).strip()[:60] or "Sans nom"
    dossier = donnees / "musiques"
    dossier.mkdir(exist_ok=True)
    if not list(dossier.glob(f"{empreinte}-*.m4a")):
        with tempfile.TemporaryDirectory(dir=dossier) as t:
            (Path(t) / "recu").write_bytes(contenu)
            sortie = Path(t) / "pret.m4a"
            r = ffmpeg("-i", str(Path(t) / "recu"), "-vn", "-map_metadata", "-1", "-t", "300", "-ac", "2", "-c:a", "aac",
                                   "-b:a", "112k", "-movflags", "+faststart", str(sortie), delai=180)
            if r.returncode or not sortie.is_file():
                raise MusiqueRefusee("Ce fichier n'est pas un morceau que l'app sait lire.")
            sortie.replace(dossier / f"{empreinte}-{propre}.m4a")
    return f"moi:{empreinte}"


def retirer(donnees: Path, id_: str) -> None:
    if not id_.startswith("moi:"):
        raise MusiqueRefusee("Ce morceau est livré avec l'app.")
    chemin(donnees, id_).unlink()
