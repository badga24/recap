"""Ce que tous les liens ont en commun, relevés à la main ou par un modèle : leur source, et les personnes citées."""
import sqlite3
from pathlib import Path

from recap.communs.erreurs import Introuvable

TEXTE_MAX = 80  # la précision d'un lien
CITATION_MAX = 300


def chemin_image(c: sqlite3.Connection, donnees: Path, extrait_id: int) -> Path:
    """L'image tirée d'une vidéo, ou la photo elle-même."""
    e = c.execute("""SELECT COALESCE(e.chemin, f.chemin) AS chemin FROM extrait e JOIN fichier f ON f.id = e.fichier_id
                     WHERE e.id = ? AND e.type = 'image'""", (extrait_id,)).fetchone()
    if not e or not (donnees / e["chemin"]).is_file():
        raise Introuvable("Cette image n'existe plus.")
    return donnees / e["chemin"]


def verifier_personnes(c: sqlite3.Connection, ids: set[int]) -> None:
    if any(not c.execute("SELECT 1 FROM personne WHERE id = ?", (i,)).fetchone() for i in ids):
        raise Introuvable("Une de ces personnes n'existe plus. Recharge la page.")
