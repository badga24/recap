"""Un adaptateur par modèle. Tous offrent la même chose : dire ce qu'ils savent faire, et répondre."""
import json
import sqlite3
from pathlib import Path

from recap.moteurs import api, commande, local
from recap.moteurs.commun import Appel, ErreurMoteur

__all__ = ["Appel", "ErreurMoteur", "FOURNIS", "etat", "ouvrir", "paralleles"]

VISION = ["expressions", "postures", "activites", "relations", "scene"]
LANGAGE = ["textes", "raconter", "mettre_en_scene", "deduire_marque", "decorer"]

# Ceux que l'app connaît d'avance : nom, genre, réglages, travaux.
FOURNIS = [
    ("Recap", "local", {}, ["positions", "filmer"]),
    ("Visages", "local", {"modeles": ["visages"]}, ["visages"]),
    ("MediaPipe visage", "local", {"modeles": ["expressions"]}, ["expressions"]),
    ("MediaPipe posture", "local", {"modeles": ["postures"]}, ["postures"]),
    ("Claude Code", "commande", {"programme": "claude"}, VISION + LANGAGE),
    ("Codex", "commande", {"programme": "codex"}, VISION + LANGAGE),
]


def travaux(genre: str, reglages: dict) -> list[str]:
    """Ce que sait faire un moteur ajouté par le créateur."""
    return (VISION if reglages.get("images", True) else []) + LANGAGE if genre in ("api", "mcp") else []


def etat(moteur: sqlite3.Row, donnees: Path) -> tuple[bool, str]:
    """Utilisable maintenant ? Sinon, ce qu'il manque."""
    reglages = json.loads(moteur["reglages"])
    if moteur["genre"] == "commande":
        return commande.etat(reglages["programme"])
    if moteur["genre"] == "local":
        absents = [m for m in reglages.get("modeles", []) if not local.installe(donnees, m)]
        return not absents, "À installer" if absents else "Prêt"
    if moteur["genre"] == "api":
        return api.etat(moteur["id"], reglages)
    return True, "Attend l'IA que tu as reliée"


def paralleles(moteur: sqlite3.Row) -> int:
    """Combien de demandes à la fois. Un modèle local occupe déjà tout l'ordinateur."""
    if api.sur_place(json.loads(moteur["reglages"])):
        return 1
    return {"commande": 3, "api": 4}.get(moteur["genre"], 1)


def ouvrir(moteur: sqlite3.Row, modele: str | None, donnees: Path):
    """Un objet avec `repondre(appel) -> (réponse, modèle exact)`. Une famille locale reçoit l'image d'origine."""
    reglages = json.loads(moteur["reglages"])
    if moteur["genre"] == "commande":
        return commande.OUTILS[reglages["programme"]](modele)
    if moteur["genre"] == "api":
        return api.ouvrir(moteur["id"], reglages, modele)
    if moteur["genre"] == "local":
        return local.ouvrir(moteur["nom"], donnees)
    raise ErreurMoteur("Cette session attend l'IA que tu as reliée.")
