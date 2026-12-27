"""Relever les liens avec un modèle : ce qui reste à chercher, extrait par extrait et famille par famille."""
import json
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path

from recap.communs import choix_liens, preparation, sessions
from recap.communs.contrat import ReponseRefusee
from recap.communs.erreurs import Introuvable
from recap.communs.sessions import ATTENDRE, FINI, SUITE, Contexte, SessionRefusee
from recap.domaines.analyse import lier, visages
from recap.moteurs import Appel
from recap.socle import langues
from recap.socle.base import en_une_fois

# ---- Lancer ----

def restantes(c: sqlite3.Connection, evenement_id: int, famille: str, auto: bool = False) -> list[int]:
    """Les extraits où cette famille n'a pas été cherchée, et ne l'est pas en ce moment. « auto » : ni là où elle a échoué, sinon l'app recommencerait sans fin."""
    return [e["id"] for e in c.execute(
        """SELECT e.id FROM extrait e JOIN famille fa ON fa.id = :f AND fa.type_extrait = e.type
           LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
           WHERE :e IN (f.evenement_id, a.evenement_id) AND NOT EXISTS (
             SELECT 1 FROM tache t JOIN session s ON s.id = t.session_id
             WHERE t.extrait_id = e.id AND t.famille_id = :f AND s.ecartee = 0
               AND (t.etat = 'terminee' OR (:auto AND t.etat = 'echouee') OR (t.etat IN ('attente', 'en_cours') AND s.etat IN ('en_cours', 'pause'))))
           ORDER BY f.pris_le IS NULL, f.pris_le, e.id""", {"e": evenement_id, "f": famille, "auto": auto})]


def lancer(c: sqlite3.Connection, donnees: Path, evenement_id: int, familles: list[str], moteur_id: int, modele: str | None) -> list[int]:
    """Ouvre une session, précédée d'une recherche des visages s'il en manque. Rend les sessions à démarrer."""
    connues = {f["id"]: f for f in c.execute("SELECT id, nom, prerequis_id FROM famille WHERE actif = 1")}
    for f in familles:
        if f not in connues:
            raise SessionRefusee("Cette famille n'existe pas.")
        sessions.moteur_ou_erreur(c, donnees, moteur_id, f, modele)
    preparation.preparer_evenement(c, donnees, evenement_id)
    ouvertes = []
    besoin = {connues[f]["prerequis_id"] for f in familles} - {None} - set(familles)
    for avant in besoin:
        if restantes(c, evenement_id, avant):
            m = c.execute("SELECT id FROM moteur WHERE nom = 'Visages'").fetchone()
            try:
                sessions.moteur_ou_erreur(c, donnees, m["id"], avant)
            except SessionRefusee:
                raise SessionRefusee("Il faut d'abord trouver les visages. Installe le modèle « Visages » dans les réglages.") from None
            ouvertes.append(ouvrir_liens(c, evenement_id, [avant], m["id"], None))
    ouvertes.append(ouvrir_liens(c, evenement_id, familles, moteur_id, modele))
    if not any(ouvertes):
        raise SessionRefusee("Tout a déjà été analysé.")
    return [s for s in ouvertes if s]


def ouvrir_liens(c: sqlite3.Connection, evenement_id: int, familles: list[str], moteur_id: int, modele: str | None, auto: bool = False) -> int | None:
    """« auto » : une détection que l'app lance d'elle-même (detection.py)."""
    with en_une_fois(c):
        a_faire = [(x, f) for f in familles for x in restantes(c, evenement_id, f, auto)]
        if not a_faire:
            return None
        s = sessions.ouvrir(c, "lier", moteur_id, modele, reglages=json.dumps({"evenement": evenement_id, **({"auto": True} if auto else {})}))
        c.executemany("INSERT INTO tache(session_id, extrait_id, famille_id) VALUES (?, ?, ?)", [(s, x, f) for x, f in a_faire])
    return s


# ---- Prendre et rendre le travail ----

@dataclass(frozen=True)
class Lot:
    """Les familles à chercher ensemble dans un extrait. La première tâche donne son numéro à la demande."""
    extrait: int
    taches: list[int]
    familles: list[str]


_PRETE = """(f.prerequis_id IS NULL OR EXISTS (
  SELECT 1 FROM tache p JOIN session s ON s.id = p.session_id WHERE p.extrait_id = t.extrait_id
    AND p.famille_id = f.prerequis_id AND p.etat = 'terminee' AND s.ecartee = 0))"""
_EN_ATTENTE = "FROM tache t JOIN famille f ON f.id = t.famille_id WHERE t.session_id = ? AND t.etat = 'attente'"


def prendre(c: sqlite3.Connection, session_id: int, ensemble: bool) -> Lot | str:
    """Le travail suivant. « ensemble » : toutes les familles d'un extrait en une seule demande."""
    with en_une_fois(c):
        # Un extrait dont tout est prêt d'abord : sinon il faudrait l'envoyer deux fois.
        premier = c.execute(f"SELECT t.extrait_id {_EN_ATTENTE} GROUP BY t.extrait_id HAVING MIN({_PRETE}) ORDER BY MIN(t.id) LIMIT 1",
                            (session_id,)).fetchone()
        if not premier:
            etats = {t["etat"] for t in c.execute("SELECT DISTINCT etat FROM tache WHERE session_id = ?", (session_id,))}
            if not etats & {"attente", "en_cours"}:
                return FINI
            if "attente" not in etats or _visages_en_route(c):
                return ATTENDRE
            premier = c.execute(f"SELECT t.extrait_id {_EN_ATTENTE} AND {_PRETE} ORDER BY t.id LIMIT 1", (session_id,)).fetchone()
            if not premier:
                if _sans_visages(c, session_id):
                    return FINI
                raise SessionRefusee("La recherche des visages n'est pas finie. Reprends-la d'abord.")
        siennes = c.execute(f"SELECT t.id, t.famille_id {_EN_ATTENTE} AND {_PRETE} AND t.extrait_id = ? ORDER BY t.id LIMIT ?",
                            (session_id, premier["extrait_id"], -1 if ensemble else 1)).fetchall()
        c.executemany("UPDATE tache SET etat = 'en_cours', essais = essais + 1 WHERE id = ?", [(t["id"],) for t in siennes])
        return Lot(premier["extrait_id"], [t["id"] for t in siennes], [t["famille_id"] for t in siennes])


def _visages_en_route(c: sqlite3.Connection) -> bool:
    return bool(c.execute("""SELECT 1 FROM session s JOIN tache t ON t.session_id = s.id WHERE s.etat = 'en_cours'
                             AND t.famille_id = ? AND t.etat IN ('attente', 'en_cours')""", (visages.FAMILLE,)).fetchone())


def _sans_visages(c: sqlite3.Connection, session_id: int) -> bool:
    """Une photo où la recherche des visages a échoué ne donnera rien de plus : on la laisse, et la session finit. Faux si cette recherche est en pause."""
    if c.execute(
            """SELECT 1 FROM tache t JOIN tache p ON p.extrait_id = t.extrait_id AND p.famille_id = ? JOIN session s ON s.id = p.session_id
               WHERE t.session_id = ? AND t.etat = 'attente' AND p.etat = 'attente' AND s.etat = 'pause'""", (visages.FAMILLE, session_id)).fetchone():
        return False
    c.execute("UPDATE tache SET etat = 'echouee', erreur = 'Les visages n''ont pas pu être cherchés.' WHERE session_id = ? AND etat = 'attente'", (session_id,))
    return True


def reposer(c: sqlite3.Connection, taches: list[int], erreur: str | None = None, echec: bool = False) -> None:
    c.executemany("UPDATE tache SET etat = ?, erreur = ? WHERE id = ? AND etat = 'en_cours'",
                  [("echouee" if echec else "attente", erreur, t) for t in taches])


def passer(c: sqlite3.Connection, lot: Lot) -> None:
    with en_une_fois(c):
        choix_liens.noter_absents(c, lot.extrait, lot.familles)
        c.executemany("UPDATE tache SET etat = 'terminee' WHERE id = ?", [(t,) for t in lot.taches])


def _pas_lier(x: Contexte) -> str:
    lot = prendre(x.c, x.session["id"], ensemble=x.genre != "local")
    if isinstance(lot, str):
        return lot
    debut = time.monotonic()
    try:
        if lot.familles == [visages.FAMILLE]:
            visages.chercher(x.c, x.donnees, x.moteur, x.session["id"], lot.taches[0], lot.extrait)
        else:
            demande = lier.preparer(x.c, x.donnees, lot.extrait, lot.familles, lot.taches[0], x.session["id"])
            if demande.vide:
                passer(x.c, lot)
                return SUITE
            image = demande.image_annotee() if x.genre != "local" else None
            appel = Appel(lier.consignes(langues.lire(x.donnees)), demande.json, demande.schema, (image,) if image else (), contexte=demande)
            acceptes, refus = x.demander(appel, lambda r: lier.verifier(demande, r))
            lier.enregistrer(x.c, x.session["id"], lot.taches, demande, acceptes, refus)
    except ReponseRefusee as e:
        reposer(x.c, lot.taches, str(e)[:1000], echec=True)
        return SUITE
    except Introuvable as e:  # le fichier a disparu du disque
        reposer(x.c, lot.taches, str(e), echec=True)
        return SUITE
    except BaseException:
        reposer(x.c, lot.taches)
        raise
    sessions.mesurer(x.c, x.session["moteur_id"], lot.familles, (time.monotonic() - debut) * 1000 / len(lot.taches))
    return SUITE


def _a_l_arret(x: Contexte) -> None:
    if x.c.execute("SELECT 1 FROM moteur WHERE id = ? AND nom = 'Visages'", (x.session["moteur_id"],)).fetchone():
        visages.regrouper(x.c)


sessions.PAS["lier"] = _pas_lier
sessions.A_L_ARRET["lier"] = _a_l_arret


# ---- Changer ----

def ecarter(c: sqlite3.Connection, id_: int, ecartee: bool) -> None:
    """Ignore tous les liens d'une session dont les résultats sont mauvais, sans rien effacer."""
    s = sessions.lire(c, id_)
    if s["type"] != "lier" or c.execute("SELECT 1 FROM tache WHERE session_id = ? AND famille_id = ?", (id_, visages.FAMILLE)).fetchone():
        raise SessionRefusee("Cette session ne peut pas être écartée.")
    if s["etat"] in ("en_cours", "pause"):
        sessions.changer(c, id_, "arretee")
    c.execute("UPDATE session SET ecartee = ? WHERE id = ?", (ecartee, id_))


def confier(c: sqlite3.Connection, donnees: Path, id_: int, moteur_id: int, modele: str | None) -> int:
    """Un autre modèle reprend ce qui reste. Ce qui est déjà fait est gardé."""
    s = sessions.lire(c, id_)
    if s["type"] != "lier" or s["etat"] not in ("en_cours", "pause"):
        raise SessionRefusee("Il n'y a plus rien à confier.")
    reste = c.execute("SELECT DISTINCT famille_id FROM tache WHERE session_id = ? AND etat <> 'terminee'", (id_,)).fetchall()
    for t in reste:
        sessions.moteur_ou_erreur(c, donnees, moteur_id, t["famille_id"], modele)
    with en_une_fois(c):
        nouvelle = sessions.ouvrir(c, "lier", moteur_id, modele, reglages=s["reglages"])
        c.execute("UPDATE tache SET session_id = ?, etat = 'attente', essais = 0, erreur = NULL WHERE session_id = ? AND etat <> 'terminee'",
                  (nouvelle, id_))
        c.execute("UPDATE session SET etat = 'arretee', fin = CURRENT_TIMESTAMP WHERE id = ?", (id_,))
    return nouvelle
