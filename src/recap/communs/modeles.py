"""Les modèles de chaque fournisseur : ceux que l'app connaît d'avance, puis ceux que le créateur ajoute."""
import json
import sqlite3
from dataclasses import dataclass

from recap import moteurs
from recap.communs.erreurs import Introuvable, SessionRefusee
from recap.socle.catalogue import modeles_livres

A_CHOISIR = ("commande", "api")  # les autres moteurs n'ont pas de liste : un modèle de l'app, ou une IA reliée par MCP, est son propre modèle


@dataclass(frozen=True)
class Modele:
    nom: str | None  # tel que le fournisseur l'écrit ; vide = le moteur lui-même
    libelle: str
    images: bool
    en_ligne: bool
    ajoute: bool = False


def lister(c: sqlite3.Connection, moteur: sqlite3.Row) -> list[Modele]:
    if moteur["genre"] not in A_CHOISIR:
        return [Modele(None, moteur["nom"], True, moteurs.en_ligne(moteur, None))]
    livres = modeles_livres(json.loads(moteur["reglages"]))
    # Un modèle ajouté que l'app s'est mise à connaître n'apparaît qu'une fois.
    ajoutes = [x for x in c.execute("SELECT nom, images FROM modele WHERE moteur_id = ? ORDER BY rowid", (moteur["id"],)) if x["nom"] not in dict(livres)]
    return [*(Modele(nom, libelle, True, moteurs.en_ligne(moteur, nom)) for nom, libelle in livres),
            *(Modele(x["nom"], x["nom"], bool(x["images"]), moteurs.en_ligne(moteur, x["nom"]), ajoute=True) for x in ajoutes)]


def ajouter(c: sqlite3.Connection, moteur_id: int, nom: str, images: bool) -> None:
    m = c.execute("SELECT * FROM moteur WHERE id = ? AND actif = 1", (moteur_id,)).fetchone()
    if not m or m["genre"] not in A_CHOISIR:
        raise Introuvable("Cette IA n'a pas de liste de modèles.")
    if nom.startswith("-") or len(nom.split()) != 1:  # il devient une option de Claude Code ou de Codex
        raise SessionRefusee("Écris le nom exact du modèle, sans espace.")
    if nom in {x.nom for x in lister(c, m)}:
        raise SessionRefusee("Ce modèle est déjà dans la liste.")
    c.execute("INSERT INTO modele(moteur_id, nom, images) VALUES (?, ?, ?)", (moteur_id, nom, images))


def retirer(c: sqlite3.Connection, moteur_id: int, nom: str) -> None:
    """Les sessions passées gardent son nom."""
    if not c.execute("DELETE FROM modele WHERE moteur_id = ? AND nom = ?", (moteur_id, nom)).rowcount:
        raise Introuvable("Ce modèle n'est pas dans ceux que tu as ajoutés.")
