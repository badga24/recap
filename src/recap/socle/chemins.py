"""Où sont les ressources livrées avec l'app, et les données de l'utilisateur."""
import os
import sys
from pathlib import Path

from platformdirs import user_data_dir

# Dans le programme empaqueté, PyInstaller dépose les ressources dans _MEIPASS.
RACINE = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[3]))


def ressource(chemin: str) -> Path:
    return RACINE / chemin


def dossier_donnees() -> Path:
    """Hors du programme, pour qu'une mise à jour n'efface rien."""
    dossier = Path(os.environ.get("RECAP_DONNEES") or user_data_dir("recap", appauthor=False))
    dossier.mkdir(parents=True, exist_ok=True)
    return dossier
