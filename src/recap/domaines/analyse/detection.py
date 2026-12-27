"""La détection automatique : ce que les petits modèles de l'app trouvent seuls, sur l'ordinateur, sans qu'on le demande.

Les visages d'abord, puis les positions, les expressions et les postures. Rien ne part en ligne.
"""
import sqlite3
from pathlib import Path

from recap import moteurs
from recap.communs import preparation
from recap.domaines.analyse import releve, visages

# Le modèle de l'app -> la famille qu'il cherche. Les visages sont en tête : les autres en ont besoin.
MODELES = {"Visages": visages.FAMILLE, "Recap": "positions", "MediaPipe visage": "expressions", "MediaPipe posture": "postures"}


def a_faire(c: sqlite3.Connection, donnees: Path, evenement_id: int) -> list[tuple[int, str]]:
    """Ce qu'on peut lancer maintenant : un modèle et sa famille. Rien si une détection est en pause : on attend qu'elle reprenne."""
    if c.execute("""SELECT 1 FROM session WHERE type = 'lier' AND etat = 'pause' AND json_extract(reglages, '$.auto')
                    AND json_extract(reglages, '$.evenement') = ?""", (evenement_id,)).fetchone():
        return []
    connus = {m["nom"]: m for m in c.execute("SELECT * FROM moteur WHERE genre = 'local' AND actif = 1")}
    prets = [(connus[nom], famille) for nom, famille in MODELES.items() if nom in connus and moteurs.etat(connus[nom], donnees)[0]]
    if not any(famille == visages.FAMILLE for _, famille in prets):
        return []
    return [(m["id"], famille) for m, famille in prets if releve.restantes(c, evenement_id, famille, auto=True)]


def lancer(c: sqlite3.Connection, donnees: Path, evenement_id: int) -> list[int]:
    """Une session par modèle. Rend celles à démarrer : aucune si tout est déjà fait, en route, ou pas installé."""
    preparation.preparer_evenement(c, donnees, evenement_id)
    ouvertes = [releve.ouvrir_liens(c, evenement_id, [famille], moteur_id, None, auto=True) for moteur_id, famille in a_faire(c, donnees, evenement_id)]
    return [s for s in ouvertes if s]
