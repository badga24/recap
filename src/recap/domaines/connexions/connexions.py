"""Les accès ouverts à l'extérieur de l'app : une IA reliée par MCP, ou une personne qui regarde un récap.

La base ne garde que l'empreinte des jetons : même en la lisant, on ne peut pas s'en servir.
"""
import hashlib
import json
import secrets
import sqlite3

from recap import moteurs
from recap.communs import creations
from recap.communs.creations import VISUEL
from recap.communs.erreurs import Introuvable
from recap.communs.sessions import SessionRefusee
from recap.socle.base import en_une_fois


def _empreinte(jeton: str) -> str:
    return hashlib.sha256(jeton.encode()).hexdigest()


def _nouveau_jeton() -> str:
    return secrets.token_urlsafe(32)


# ---- Les IA reliées ----

def relier(c: sqlite3.Connection, nom: str, en_ligne: bool, voir_images: bool, jours: int | None) -> tuple[int, str]:
    """Ouvre un accès, et l'ajoute aux modèles qu'on peut choisir. Le jeton n'est rendu qu'ici."""
    expirer(c)
    if c.execute("SELECT 1 FROM moteur WHERE nom = ? AND version = '' AND actif = 1", (nom,)).fetchone():
        raise SessionRefusee("Une IA reliée porte déjà ce nom.")
    jeton, reglages = _nouveau_jeton(), {"images": voir_images}
    with en_une_fois(c):
        c.execute("UPDATE moteur SET version = 'retiré ' || id WHERE nom = ? AND version = '' AND actif = 0", (nom,))
        m = c.execute("INSERT INTO moteur(nom, genre, reglages) VALUES (?, 'mcp', ?)", (nom, json.dumps(reglages))).lastrowid
        c.executemany("INSERT INTO capacite(moteur_id, travail) VALUES (?, ?)", [(m, t) for t in moteurs.travaux("mcp", reglages)])
        id_ = c.execute("""INSERT INTO connexion(moteur_id, portee, jeton_hache, voir_images, expire_le)
                           VALUES (?, ?, ?, ?, datetime('now', ?))""",
                        (m, "en_ligne" if en_ligne else "locale", _empreinte(jeton), voir_images, f"+{jours} days" if jours else None)).lastrowid
    return id_, jeton


def trouver(c: sqlite3.Connection, jeton: str, en_ligne: bool) -> sqlite3.Row | None:
    """Un accès créé pour cet ordinateur ne marche pas depuis Internet."""
    expirer(c)
    return c.execute("SELECT * FROM connexion WHERE jeton_hache = ? AND active = 1 AND portee = ?",
                     (_empreinte(jeton), "en_ligne" if en_ligne else "locale")).fetchone()


def lister(c: sqlite3.Connection) -> list[dict]:
    expirer(c)
    return [{**dict(x), "voir_images": bool(x["voir_images"])} for x in c.execute(
        """SELECT x.id, x.portee, x.voir_images, x.expire_le, m.id AS moteur_id, m.nom,
                  (SELECT MAX(vue_le) FROM session s WHERE s.moteur_id = m.id) AS vue_le
           FROM connexion x JOIN moteur m ON m.id = x.moteur_id WHERE x.active = 1 ORDER BY x.id""")]


def couper(c: sqlite3.Connection, id_: int) -> None:
    if not c.execute("UPDATE connexion SET active = 0 WHERE id = ? AND active = 1", (id_,)).rowcount:
        raise Introuvable("Cet accès n'existe plus.")
    _retirer_moteurs(c)


def expirer(c: sqlite3.Connection) -> None:
    if c.execute("UPDATE connexion SET active = 0 WHERE active = 1 AND expire_le < datetime('now')").rowcount:
        _retirer_moteurs(c)


def _retirer_moteurs(c: sqlite3.Connection) -> None:
    """Son nom reste sur ce qu'elle a déjà fait. Ce qu'elle n'a pas fini attend un autre modèle."""
    coupes = "SELECT id FROM moteur WHERE genre = 'mcp' AND id NOT IN (SELECT moteur_id FROM connexion WHERE active = 1)"
    with en_une_fois(c):
        c.execute(f"UPDATE session SET etat = 'pause', erreur = 'L''accès de cette IA est coupé.' WHERE etat = 'en_cours' AND moteur_id IN ({coupes})")
        c.execute(f"""UPDATE tache SET etat = 'attente' WHERE etat = 'en_cours'
                      AND session_id IN (SELECT id FROM session WHERE etat = 'pause' AND moteur_id IN ({coupes}))""")
        c.execute(f"UPDATE moteur SET actif = 0 WHERE id IN ({coupes})")


# ---- Les liens de partage ----

def partager(c: sqlite3.Connection, creation: int, jours: int) -> str:
    if not creations.lire(c, creation, VISUEL)["contenu"]:
        raise Introuvable("Ce visuel n'est pas encore prêt.")
    jeton = _nouveau_jeton()
    c.execute("INSERT INTO partage(creation_id, jeton_hache, expire_le) VALUES (?, ?, datetime('now', ?))", (creation, _empreinte(jeton), f"+{jours} days"))
    return jeton


def partages(c: sqlite3.Connection, creation: int) -> list[dict]:
    return [dict(p) for p in c.execute(
        "SELECT id, expire_le FROM partage WHERE creation_id = ? AND coupe = 0 AND expire_le > datetime('now') ORDER BY id", (creation,))]


def couper_partage(c: sqlite3.Connection, id_: int) -> None:
    if not c.execute("UPDATE partage SET coupe = 1 WHERE id = ?", (id_,)).rowcount:
        raise Introuvable("Ce lien n'existe plus.")


def creation_partagee(c: sqlite3.Connection, jeton: str) -> int | None:
    p = c.execute("SELECT creation_id FROM partage WHERE jeton_hache = ? AND coupe = 0 AND expire_le > datetime('now')", (_empreinte(jeton),)).fetchone()
    return p and p["creation_id"]
