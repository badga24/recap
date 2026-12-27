"""Ce que le créateur a changé à la liste des liens : un nom, un lien écarté, ou sa version à la place.

liens.md est relu à chaque démarrage : ses choix sont gardés à part, dans choix_lien, et ce module les applique.
"""
import sqlite3
from collections.abc import Iterable

from recap.socle.langues import FRANCAIS, traduire

# Le code s'en sert dans ses calculs ou ses vérifications : on peut les renommer ou les écarter, pas changer leur sens.
_SENS_FIXE = {"est_flou", "a_le_visage_cache", "a_dit", "est_cite"}


def sens_fixe(type_: sqlite3.Row) -> bool:
    return type_["famille_id"] == "positions" or type_["id"] in _SENS_FIXE


def renommes(c: sqlite3.Connection) -> dict[str, str]:
    return {t["type_lien_id"]: t["libelle"] for t in c.execute("SELECT type_lien_id, libelle FROM choix_lien WHERE libelle IS NOT NULL")}


def libelles(c: sqlite3.Connection, langue: str = FRANCAIS) -> dict[str, str]:
    """Le nom affiché de chaque lien. Les mots du créateur ne sont pas traduits."""
    siens = renommes(c)
    return {t["id"]: siens.get(t["id"]) or (t["libelle"] if t["cree_le"] else traduire(t["libelle"], langue))
            for t in c.execute("SELECT id, libelle, cree_le FROM type_lien")}


def ecartes(c: sqlite3.Connection) -> set[str]:
    """Ceux qu'il ne veut plus voir : ni dans les listes, ni dans la relecture, ni dans les histoires."""
    return {t["type_lien_id"] for t in c.execute("SELECT type_lien_id FROM choix_lien WHERE ecarte = 1")}


def non_cherches(c: sqlite3.Connection) -> set[str]:
    """Les écartés qu'on ne demande plus aux modèles. Les autres restent relevés sans être montrés : le code en a besoin, ou leur série.
    Sans « a le visage neutre », Karim sourirait sur toutes ses photos."""
    caches = ecartes(c)
    types = c.execute("SELECT id, famille_id, serie FROM type_lien WHERE actif = 1").fetchall()
    series = {t["serie"] for t in types if t["id"] not in caches} - {None}
    return {t["id"] for t in types if t["id"] in caches and not sens_fixe(t) and t["serie"] not in series}


def noter_absents(c: sqlite3.Connection, extrait_id: int, familles: Iterable[str] | None = None) -> None:
    """Avant d'enregistrer ce qu'on a relevé sur un extrait : les liens de ces familles qu'on n'y a pas cherchés, car écartés.
    S'ils reviennent un jour, cet extrait ne comptera pas dans leurs totaux. Sans familles : un relevé à la main, qui les voit toutes."""
    absents = non_cherches(c)
    voulues = None if familles is None else set(familles)
    for t in c.execute("SELECT id, famille_id FROM type_lien WHERE actif = 1").fetchall():
        if voulues is not None and t["famille_id"] not in voulues:
            continue
        if t["id"] not in absents:
            c.execute("DELETE FROM lien_non_cherche WHERE type_lien_id = ? AND extrait_id = ?", (t["id"], extrait_id))
        elif not c.execute(  # déjà cherché ici avant d'être écarté : cela reste vrai
                """SELECT 1 FROM lien WHERE extrait_id = :x AND session_id IS NULL AND retire = 0
                   UNION ALL SELECT 1 FROM tache t JOIN session s ON s.id = t.session_id
                   WHERE t.extrait_id = :x AND t.famille_id = :f AND t.etat = 'terminee' AND s.ecartee = 0""",
                {"x": extrait_id, "f": t["famille_id"]}).fetchone():
            c.execute("INSERT OR IGNORE INTO lien_non_cherche(type_lien_id, extrait_id) VALUES (?, ?)", (t["id"], extrait_id))


def absents(c: sqlite3.Connection) -> dict[str, set[int]]:
    """Pour chaque lien, les extraits analysés pendant qu'il était écarté."""
    lus: dict[str, set[int]] = {}
    for x in c.execute("SELECT type_lien_id, extrait_id FROM lien_non_cherche"):
        lus.setdefault(x["type_lien_id"], set()).add(x["extrait_id"])
    return lus
