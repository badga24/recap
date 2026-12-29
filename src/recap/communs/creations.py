"""Ce qu'on fabrique pour un récap : histoires, visuels. Une création terminée ne change plus, on en fait une nouvelle version."""
import json
import sqlite3
from collections.abc import Iterable, Mapping

from recap.communs.erreurs import Introuvable
from recap.socle.base import en_une_fois

HISTOIRE, VISUEL = "histoire", "visuel"
ATTENDRE, FINI = "attendre", "fini"  # voir sessions.py


def lire(c: sqlite3.Connection, id_: int, type_: str | None = None) -> sqlite3.Row:
    ligne = c.execute("SELECT * FROM creation WHERE id = ? AND (? IS NULL OR type = ?)", (id_, type_, type_)).fetchone()
    if not ligne:
        raise Introuvable("Cette version n'existe plus. Recharge la page.")
    return ligne


def nouvelle(c: sqlite3.Connection, recap: int, type_: str, personne: int | None, session: int | None = None,
             partie: str | None = None) -> int:
    """Une version vide, à remplir."""
    return c.execute(
        """INSERT INTO creation(recap_id, type, personne_id, partie, session_id, version)
           SELECT :r, :t, :p, :x, :s, 1 + IFNULL(MAX(version), 0) FROM creation
           WHERE recap_id = :r AND type = :t AND personne_id IS :p AND partie IS :x""",
        {"r": recap, "t": type_, "p": personne, "x": partie, "s": session}).lastrowid


def terminer(c: sqlite3.Connection, id_: int, contenu: dict | None, liens: Mapping[int, str] = {}, sources: Iterable[int] = (),
             chemin: str | None = None) -> bool:
    """Remplit la version et garde ses sources. Faux si elle est arrivée trop tard. Dans une transaction."""
    if not c.execute(
            """UPDATE creation SET contenu = ?, chemin = ? WHERE id = ? AND contenu IS NULL AND chemin IS NULL
               AND (session_id IS NULL OR session_id IN (SELECT id FROM session WHERE etat IN ('en_cours', 'pause')))""",
            (contenu and json.dumps(contenu, ensure_ascii=False), chemin, id_)).rowcount:
        return False
    c.executemany("INSERT INTO creation_lien(creation_id, lien_id, cle) SELECT ?, id, ? FROM lien WHERE id = ?",
                  [(id_, cle, lien) for lien, cle in liens.items()])
    c.executemany("INSERT INTO creation_source(creation_id, source_id) SELECT ?, id FROM creation WHERE id = ?",
                  [(id_, s) for s in set(sources)])
    # La première version est choisie d'office ; ensuite, c'est le créateur qui décide.
    c.execute("""UPDATE creation SET choisie = 1 WHERE id = :i AND NOT EXISTS (
                   SELECT 1 FROM creation a JOIN creation b ON b.id = :i WHERE a.choisie = 1 AND a.recap_id = b.recap_id
                     AND a.type = b.type AND a.personne_id IS b.personne_id AND a.partie IS b.partie)""", {"i": id_})
    return True


def garder(c: sqlite3.Connection, id_: int) -> None:
    with en_une_fois(c):
        v = lire(c, id_)
        if v["contenu"] is None and v["chemin"] is None:
            raise Introuvable("Cette version n'est pas finie.")
        c.execute("UPDATE creation SET choisie = 0 WHERE recap_id = ? AND type = ? AND personne_id IS ? AND partie IS ?",
                  (v["recap_id"], v["type"], v["personne_id"], v["partie"]))
        c.execute("UPDATE creation SET choisie = 1 WHERE id = ?", (id_,))


def choisie(c: sqlite3.Connection, recap: int, type_: str, personne: int | None) -> sqlite3.Row | None:
    return c.execute("SELECT * FROM creation WHERE recap_id = ? AND type = ? AND personne_id IS ? AND partie IS NULL AND choisie = 1",
                     (recap, type_, personne)).fetchone()


# ---- La file d'une session : ses versions encore vides ----

def prendre(c: sqlite3.Connection, session_id: int) -> sqlite3.Row | str:
    """La prochaine version à remplir : les personnes d'abord, le groupe quand elles sont toutes faites."""
    with en_une_fois(c):
        vides = c.execute(
            """SELECT c.*, json_type(s.reglages, '$.dossiers."' || c.id || '"') IS NOT NULL AS en_cours
               FROM creation c JOIN session s ON s.id = c.session_id
               WHERE s.id = ? AND c.contenu IS NULL AND c.chemin IS NULL
                 AND json_type(s.reglages, '$.echecs."' || c.id || '"') IS NULL
               ORDER BY c.personne_id IS NULL, c.id""", (session_id,)).fetchall()
        if not vides:
            return FINI
        libre = next((v for v in vides if not v["en_cours"]), None)
        if libre is None or (libre["type"] == HISTOIRE and libre["personne_id"] is None and len(vides) > 1):
            return ATTENDRE
        noter(c, libre, "dossiers", {})
    return libre


def noter(c: sqlite3.Connection, creation: sqlite3.Row, ou: str, valeur) -> None:
    c.execute(f"""UPDATE session SET reglages = json_set(reglages, '$.{ou}."{creation['id']}"', json(?)) WHERE id = ?""",
              (json.dumps(valeur, ensure_ascii=False), creation["session_id"]))


def dossier(c: sqlite3.Connection, creation: sqlite3.Row) -> dict | None:
    reglages = json.loads(c.execute("SELECT reglages FROM session WHERE id = ?", (creation["session_id"],)).fetchone()["reglages"])
    return reglages.get("dossiers", {}).get(str(creation["id"]))


def reposer(c: sqlite3.Connection, creation: sqlite3.Row) -> None:
    c.execute(f"""UPDATE session SET reglages = json_remove(reglages, '$.dossiers."{creation['id']}"') WHERE id = ?""",
              (creation["session_id"],))


def ouvrir_file(reglages: dict) -> str:
    return json.dumps({**reglages, "dossiers": {}, "echecs": {}}, ensure_ascii=False)


def relancer_file(c: sqlite3.Connection, session_id: int | None = None) -> None:
    """Après une pause ou un arrêt : tout ce qui n'est pas rempli est à refaire."""
    c.execute("""UPDATE session SET reglages = json_set(reglages, '$.dossiers', json('{}'), '$.echecs', json('{}'))
                 WHERE json_type(reglages, '$.dossiers') IS NOT NULL AND (id = :s OR (:s IS NULL AND etat = 'pause'))""", {"s": session_id})
