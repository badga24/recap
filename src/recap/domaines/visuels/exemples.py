"""Les exemples de scènes sur mesure, livrés avec l'app dans lecteur/scenes/. Chacun commence par sa fiche, en commentaire."""
import re

from recap.socle.chemins import ressource

_FICHE = re.compile(r"<!--\n(?P<nom>.+)\n(?P<phrase>.+)\nTechnique : (?P<technique>.+)\nPhotos : (?P<mini>\d)(?: à (?P<maxi>\d))?\n-->\n")


def lister() -> list[dict]:
    """Du plus simple au plus long à lire."""
    fichiers = sorted(ressource("lecteur/scenes").glob("*.html"), key=lambda p: (p.stat().st_size, p.stem))
    return [lire_fiche(p.stem, p.read_text(encoding="utf-8")) for p in fichiers]


def lire_fiche(id_: str, code: str) -> dict:
    if not (m := _FICHE.match(code)):
        raise ValueError(f"{id_}.html : il faut un nom, une phrase, « Technique : » et « Photos : » en tête.")
    mini = int(m["mini"])
    return {"id": id_, "nom": m["nom"], "phrase": m["phrase"], "technique": m["technique"], "photos": [mini, int(m["maxi"] or mini)], "code": code}
