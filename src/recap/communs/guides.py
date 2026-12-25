"""Les guides du créateur : tons et marques. Ceux livrés avec l'app se copient, mais ne se changent pas."""
import json
import sqlite3

from recap.communs.erreurs import Introuvable


class GuideRefuse(Exception):
    """Le message est montré tel quel au créateur."""


def ajouter(c: sqlite3.Connection, type_: str, nom: str, contenu: str, reglages: dict | None = None) -> int:
    return _ecrire(c, "INSERT INTO guide(type, nom, contenu, reglages) VALUES (?, ?, ?, ?)",
                   (type_, nom, contenu, json.dumps(reglages or {}, ensure_ascii=False))).lastrowid


def modifier(c: sqlite3.Connection, type_: str, id_: int, nom: str, contenu: str, reglages: dict | None = None) -> None:
    _modifiable(c, id_, type_)
    _ecrire(c, "UPDATE guide SET nom = ?, contenu = ?, reglages = ? WHERE id = ?",
            (nom, contenu, json.dumps(reglages or {}, ensure_ascii=False), id_))


def supprimer(c: sqlite3.Connection, id_: int) -> None:
    """Les histoires déjà écrites gardent leur propre copie."""
    _modifiable(c, id_)
    c.execute("DELETE FROM guide WHERE id = ?", (id_,))


def _modifiable(c: sqlite3.Connection, id_: int, type_: str | None = None) -> None:
    g = c.execute("SELECT type, fourni FROM guide WHERE id = ?", (id_,)).fetchone()
    if not g or (type_ and g["type"] != type_):
        raise Introuvable("Ce guide n'existe plus.")
    if g["fourni"]:
        raise GuideRefuse("Ce guide est livré avec l'app. Fais-en une copie pour le changer.")


def _ecrire(c: sqlite3.Connection, requete: str, valeurs: tuple) -> sqlite3.Cursor:
    try:
        return c.execute(requete, valeurs)
    except sqlite3.IntegrityError as e:
        raise GuideRefuse("Un guide porte déjà ce nom.") from e
