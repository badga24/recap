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


def couvertures(c: sqlite3.Connection) -> dict[int, dict]:
    """La première image de chaque événement qui en a une."""
    return {f["evenement_id"]: {"id": f["id"], "marque": f["marque"]} for f in c.execute(
        """SELECT * FROM (
             SELECT f.evenement_id, f.id, substr(f.empreinte, 1, 12) AS marque,
                    ROW_NUMBER() OVER (PARTITION BY f.evenement_id ORDER BY f.pris_le IS NULL, f.pris_le, f.id) AS rang
             FROM fichier f WHERE EXISTS (SELECT 1 FROM extrait x WHERE x.fichier_id = f.id AND x.type = 'image'))
           WHERE rang = 1""")}


def photos_reparties(c: sqlite3.Connection, combien: int) -> dict[int, list[dict]]:
    """Quelques images de chaque événement, prises à des moments éloignés : deux photos de suite se ressemblent souvent."""
    rendues: dict[int, list[dict]] = {}
    for f in c.execute(
            """SELECT * FROM (
                 SELECT f.evenement_id, f.id, substr(f.empreinte, 1, 12) AS marque,
                        ROW_NUMBER() OVER ordre - 1 AS rang, COUNT(*) OVER (PARTITION BY f.evenement_id) AS total
                 FROM fichier f WHERE EXISTS (SELECT 1 FROM extrait x WHERE x.fichier_id = f.id AND x.type = 'image')
                 WINDOW ordre AS (PARTITION BY f.evenement_id ORDER BY f.pris_le IS NULL, f.pris_le, f.id))
               WHERE rang = 0 OR rang * :n / total <> (rang - 1) * :n / total ORDER BY evenement_id, rang""", {"n": combien}):
        rendues.setdefault(f["evenement_id"], []).append({"id": f["id"], "marque": f["marque"]})
    return rendues


def quitter_sans_image(c: sqlite3.Connection, personne_id: int, evenements: set[int]) -> None:
    """On est dans un événement parce qu'on y est vu : sans plus aucune image là, la personne n'en fait plus partie."""
    c.executemany("""DELETE FROM participation WHERE personne_id = :p AND evenement_id = :e
                     AND NOT EXISTS (SELECT 1 FROM album WHERE personne_id = :p AND evenement_id = :e)""",
                  [{"p": personne_id, "e": e} for e in evenements])


def verifier_personnes(c: sqlite3.Connection, ids: set[int]) -> None:
    if any(not c.execute("SELECT 1 FROM personne WHERE id = ?", (i,)).fetchone() for i in ids):
        raise Introuvable("Une de ces personnes n'existe plus. Recharge la page.")
