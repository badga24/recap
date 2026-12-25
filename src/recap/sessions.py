"""Les sessions : un passage avec un modèle. File d'attente, pause, reprise, changement de modèle.

Une tâche est enregistrée en une fois ou pas du tout. Après un arrêt, ce qui était en cours retourne en attente.
"""
import json
import logging
import sqlite3
import threading
import time
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path

from recap import base, creations, moteurs, preparation, visages
from recap.base import en_une_fois
from recap.contrats import lier
from recap.contrats.commun import ReponseRefusee
from recap.groupe import Introuvable
from recap.moteurs import Appel, ErreurMoteur
from recap.systeme import Eveil

ESSAIS = 3  # une réponse refusée est redemandée 2 fois au plus
PERDUE_APRES = "-10 minutes"
_ERREURS_MAX = 3


class SessionRefusee(Exception):
    """Le message est montré tel quel au créateur."""


# ---- Lancer ----

def moteur_ou_erreur(c: sqlite3.Connection, donnees: Path, id_: int, travail: str) -> sqlite3.Row:
    m = c.execute("SELECT * FROM moteur WHERE id = ? AND actif = 1", (id_,)).fetchone()
    if not m:
        raise Introuvable("Ce modèle n'existe plus.")
    if not c.execute("SELECT 1 FROM capacite WHERE moteur_id = ? AND travail = ?", (id_, travail)).fetchone():
        raise SessionRefusee(f"{m['nom']} ne sait pas faire ce travail.")
    pret, manque = moteurs.etat(m, donnees)
    if not pret:
        raise SessionRefusee(f"{m['nom']} : {manque.lower()}.")
    return m


def ouvrir(c: sqlite3.Connection, type_: str, moteur_id: int, modele: str | None = None, **reste) -> int:
    champs = {"type": type_, "moteur_id": moteur_id, "modele": modele, **reste}
    return c.execute(f"INSERT INTO session({', '.join(champs)}) VALUES ({', '.join('?' * len(champs))})", tuple(champs.values())).lastrowid


def restantes(c: sqlite3.Connection, evenement_id: int, famille: str) -> list[int]:
    """Les extraits où cette famille n'a pas été cherchée, et ne l'est pas en ce moment."""
    return [e["id"] for e in c.execute(
        """SELECT e.id FROM extrait e JOIN famille fa ON fa.id = :f AND fa.type_extrait = e.type
           LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
           WHERE :e IN (f.evenement_id, a.evenement_id) AND NOT EXISTS (
             SELECT 1 FROM tache t JOIN session s ON s.id = t.session_id
             WHERE t.extrait_id = e.id AND t.famille_id = :f AND s.ecartee = 0
               AND (t.etat = 'terminee' OR (t.etat IN ('attente', 'en_cours') AND s.etat IN ('en_cours', 'pause'))))
           ORDER BY f.pris_le IS NULL, f.pris_le, e.id""", {"e": evenement_id, "f": famille})]


def lancer(c: sqlite3.Connection, donnees: Path, evenement_id: int, familles: list[str], moteur_id: int, modele: str | None) -> list[int]:
    """Ouvre une session, précédée d'une recherche des visages s'il en manque. Rend les sessions à démarrer."""
    connues = {f["id"]: f for f in c.execute("SELECT id, nom, prerequis_id FROM famille")}
    for f in familles:
        if f not in connues:
            raise SessionRefusee("Cette famille n'existe pas.")
        moteur_ou_erreur(c, donnees, moteur_id, f)
    preparation.preparer_evenement(c, donnees, evenement_id)
    ouvertes = []
    besoin = {connues[f]["prerequis_id"] for f in familles} - {None} - set(familles)
    for avant in besoin:
        if restantes(c, evenement_id, avant):
            m = c.execute("SELECT id FROM moteur WHERE nom = 'Visages'").fetchone()
            try:
                moteur_ou_erreur(c, donnees, m["id"], avant)
            except SessionRefusee:
                raise SessionRefusee("Il faut d'abord trouver les visages. Installe le modèle « Visages » dans les réglages.") from None
            ouvertes.append(_ouvrir_liens(c, evenement_id, [avant], m["id"], None))
    ouvertes.append(_ouvrir_liens(c, evenement_id, familles, moteur_id, modele))
    if not any(ouvertes):
        raise SessionRefusee("Tout a déjà été analysé.")
    return [s for s in ouvertes if s]


def _ouvrir_liens(c: sqlite3.Connection, evenement_id: int, familles: list[str], moteur_id: int, modele: str | None) -> int | None:
    with en_une_fois(c):
        a_faire = [(x, f) for f in familles for x in restantes(c, evenement_id, f)]
        if not a_faire:
            return None
        s = ouvrir(c, "lier", moteur_id, modele, reglages=json.dumps({"evenement": evenement_id}))
        c.executemany("INSERT INTO tache(session_id, extrait_id, famille_id) VALUES (?, ?, ?)", [(s, x, f) for x, f in a_faire])
    return s


# ---- Prendre et rendre le travail ----

ATTENDRE, FINI, SUITE = creations.ATTENDRE, creations.FINI, "suite"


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
                raise SessionRefusee("La recherche des visages n'est pas finie. Reprends-la d'abord.")
        siennes = c.execute(f"SELECT t.id, t.famille_id {_EN_ATTENTE} AND {_PRETE} AND t.extrait_id = ? ORDER BY t.id LIMIT ?",
                            (session_id, premier["extrait_id"], -1 if ensemble else 1)).fetchall()
        c.executemany("UPDATE tache SET etat = 'en_cours', essais = essais + 1 WHERE id = ?", [(t["id"],) for t in siennes])
        return Lot(premier["extrait_id"], [t["id"] for t in siennes], [t["famille_id"] for t in siennes])


def _visages_en_route(c: sqlite3.Connection) -> bool:
    return bool(c.execute("""SELECT 1 FROM session s JOIN tache t ON t.session_id = s.id WHERE s.etat = 'en_cours'
                             AND t.famille_id = ? AND t.etat IN ('attente', 'en_cours')""", (visages.FAMILLE,)).fetchone())


def reposer(c: sqlite3.Connection, taches: list[int], erreur: str | None = None, echec: bool = False) -> None:
    c.executemany("UPDATE tache SET etat = ?, erreur = ? WHERE id = ? AND etat = 'en_cours'",
                  [("echouee" if echec else "attente", erreur, t) for t in taches])


def passer(c: sqlite3.Connection, lot: Lot) -> None:
    c.executemany("UPDATE tache SET etat = 'terminee' WHERE id = ?", [(t,) for t in lot.taches])


@dataclass
class Contexte:
    """Ce qu'un pas de travail a sous la main."""
    c: sqlite3.Connection
    donnees: Path
    session: sqlite3.Row
    genre: str
    moteur: object
    avancer: Callable[[int, float], None] = lambda *_: None

    def demander(self, appel: Appel, recevoir: Callable[[dict], object]):
        """Demande, vérifie, et redemande avec les raisons si la réponse est refusée."""
        for essai in range(ESSAIS):
            reponse, modele = self.moteur.repondre(appel)
            if modele and not self.session["modele"]:
                self.c.execute("UPDATE session SET modele = ? WHERE id = ? AND modele IS NULL", (modele, self.session["id"]))
            try:
                return recevoir(reponse)
            except ReponseRefusee as e:
                if essai == ESSAIS - 1:
                    raise
                appel = appel.corriger(e.raisons)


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
            appel = Appel(lier.CONSIGNES, demande.json, demande.schema, (image,) if image else (), contexte=demande)
            acceptes, refus = x.demander(appel, lambda r: lier.verifier(x.c, demande, r))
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
    mesurer(x.c, x.session["moteur_id"], lot.familles, (time.monotonic() - debut) * 1000 / len(lot.taches))
    return SUITE


def mesurer(c: sqlite3.Connection, moteur_id: int, travaux: list[str], ms: float) -> None:
    """La vitesse sur cet appareil, lissée : elle sert aux estimations."""
    c.executemany(
        """UPDATE capacite SET ms_par_unite = CAST(CASE WHEN ms_par_unite IS NULL THEN ? ELSE ms_par_unite * 0.8 + ? * 0.2 END AS INTEGER),
             mesure_le = CURRENT_TIMESTAMP WHERE moteur_id = ? AND travail = ?""", [(ms, ms, moteur_id, t) for t in travaux])


# Une étape de travail par type de session. Les histoires et les visuels s'ajoutent ici.
PAS: dict[str, Callable[[Contexte], str]] = {"lier": _pas_lier}
APRES: dict[str, Callable[[sqlite3.Connection, int], None]] = {}


# ---- Les ouvriers ----

class Ouvriers:
    """Fait avancer les sessions, chacune dans ses fils. Les sessions MCP avancent quand leur IA appelle."""

    def __init__(self, chemin_base: Path, donnees: Path):
        self._base, self._donnees = chemin_base, donnees
        self._fermeture, self._verrou, self._eveil = threading.Event(), threading.Lock(), Eveil()
        self._actives: dict[int, list[threading.Thread]] = {}
        self._erreurs: dict[int, int] = {}  # pannes de suite, tous fils confondus
        self._local = threading.Lock()  # un seul modèle local à la fois : il occupe tous les cœurs
        self.avancement: dict[int, float] = {}  # création -> de 0 à 1
        with closing(base.connecter(chemin_base)) as c:
            _reprendre_apres_arret(c)

    def demarrer(self, session_id: int) -> None:
        with closing(base.connecter(self._base)) as c:
            s = c.execute("""SELECT s.etat, m.genre, m.reglages FROM session s JOIN moteur m ON m.id = s.moteur_id WHERE s.id = ?""",
                          (session_id,)).fetchone()
        if not s or s["etat"] != "en_cours" or s["genre"] == "mcp":
            return
        with self._verrou:
            if any(f.is_alive() for f in self._actives.get(session_id, [])):
                return
            fils = [threading.Thread(target=self._tourner, args=(session_id,), name=f"session-{session_id}-{n}", daemon=True)
                    for n in range(moteurs.paralleles(s))]
            self._actives[session_id], self._erreurs[session_id] = fils, 0
            for f in fils:
                f.start()

    def fermer(self, delai: float = 2) -> None:
        self._fermeture.set()
        for f in [f for fils in self._actives.values() for f in fils]:
            f.join(delai)

    def attendre(self, session_id: int, delai: float = 60) -> None:
        for f in self._actives.get(session_id, []):
            f.join(delai)

    def _tourner(self, session_id: int) -> None:
        with closing(base.connecter(self._base)) as c, self._eveil.garder():
            try:
                self._avancer(c, session_id)
            except (ErreurMoteur, SessionRefusee) as e:
                _mettre_en_pause(c, session_id, str(e))
            except Exception:
                logging.exception("Session %s interrompue", session_id)
                _mettre_en_pause(c, session_id, "Une erreur inattendue a interrompu le travail. Le détail est dans recap.log.")

    def _avancer(self, c: sqlite3.Connection, session_id: int) -> None:
        session = c.execute("SELECT * FROM session WHERE id = ?", (session_id,)).fetchone()
        ligne = c.execute("SELECT * FROM moteur WHERE id = ?", (session["moteur_id"],)).fetchone()
        x = Contexte(c, self._donnees, session, ligne["genre"], moteurs.ouvrir(ligne, session["modele"], self._donnees),
                     lambda creation, part: self.avancement.__setitem__(creation, part))
        while not self._fermeture.is_set():
            if not c.execute("UPDATE session SET vue_le = CURRENT_TIMESTAMP WHERE id = ? AND etat = 'en_cours'", (session_id,)).rowcount:
                break
            try:
                if ligne["genre"] == "local":
                    with self._local:
                        suite = PAS[session["type"]](x)
                else:
                    suite = PAS[session["type"]](x)
                if suite == SUITE:
                    self._erreurs[session_id] = 0
            except ErreurMoteur:
                with self._verrou:
                    self._erreurs[session_id] += 1
                    combien = self._erreurs[session_id]
                if combien >= _ERREURS_MAX:
                    raise
                self._fermeture.wait(2 ** combien)
                continue
            if suite == FINI:
                finir(c, session_id)
                break
            if suite == ATTENDRE:
                self._fermeture.wait(0.5)
        if session["type"] == "lier" and ligne["nom"] == "Visages":
            visages.regrouper(c)


def finir(c: sqlite3.Connection, session_id: int) -> None:
    type_ = c.execute("SELECT type FROM session WHERE id = ?", (session_id,)).fetchone()["type"]
    if c.execute("UPDATE session SET etat = 'terminee', fin = CURRENT_TIMESTAMP, erreur = NULL WHERE id = ? AND etat = 'en_cours'",
                 (session_id,)).rowcount and type_ in APRES:
        APRES[type_](c, session_id)


def _mettre_en_pause(c: sqlite3.Connection, session_id: int, erreur: str | None) -> None:
    c.execute("UPDATE session SET etat = 'pause', erreur = ? WHERE id = ? AND etat = 'en_cours'", (erreur, session_id))


def _reprendre_apres_arret(c: sqlite3.Connection) -> None:
    c.execute("""UPDATE session SET etat = 'pause' WHERE etat = 'en_cours'
                 AND moteur_id IN (SELECT id FROM moteur WHERE genre <> 'mcp')""")
    c.execute("UPDATE tache SET etat = 'attente' WHERE etat = 'en_cours'")
    creations.relancer_file(c)


def oublier_les_perdues(c: sqlite3.Connection) -> None:
    """Une IA reliée qui ne donne plus signe de vie : sa session attend, et son travail en cours est à refaire."""
    c.execute(f"""UPDATE session SET etat = 'pause', erreur = 'Sans nouvelles de l''IA depuis 10 minutes.'
                  WHERE etat = 'en_cours' AND vue_le < datetime('now', '{PERDUE_APRES}')
                  AND moteur_id IN (SELECT id FROM moteur WHERE genre = 'mcp')""")
    c.execute("""UPDATE tache SET etat = 'attente' WHERE etat = 'en_cours' AND session_id IN (
                   SELECT s.id FROM session s JOIN moteur m ON m.id = s.moteur_id WHERE m.genre = 'mcp' AND s.etat = 'pause')""")


# ---- Suivre et changer ----

def _session(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    if not (s := c.execute("SELECT * FROM session WHERE id = ?", (id_,)).fetchone()):
        raise Introuvable("Cette session n'existe plus.")
    return s


def changer(c: sqlite3.Connection, id_: int, vers: str) -> None:
    depuis = {"pause": ("en_cours",), "en_cours": ("pause",), "arretee": ("en_cours", "pause")}[vers]
    if _session(c, id_)["etat"] not in depuis:
        raise SessionRefusee("Cette session a changé entre-temps. Recharge la page.")
    with en_une_fois(c):
        c.execute("UPDATE session SET etat = ?, erreur = NULL, vue_le = CURRENT_TIMESTAMP, fin = CASE WHEN ? = 'arretee' THEN CURRENT_TIMESTAMP END WHERE id = ?",
                  (vers, vers, id_))
        if vers == "arretee":
            c.execute("DELETE FROM tache WHERE session_id = ? AND etat IN ('attente', 'en_cours')", (id_,))
            c.execute("DELETE FROM creation WHERE session_id = ? AND contenu IS NULL AND chemin IS NULL", (id_,))
    if vers == "en_cours":
        c.execute("UPDATE tache SET etat = 'attente' WHERE session_id = ? AND etat = 'echouee'", (id_,))
        creations.relancer_file(c, id_)


def ecarter(c: sqlite3.Connection, id_: int, ecartee: bool) -> None:
    """Ignore tous les liens d'une session dont les résultats sont mauvais, sans rien effacer."""
    s = _session(c, id_)
    if s["type"] != "lier" or c.execute("SELECT 1 FROM tache WHERE session_id = ? AND famille_id = ?", (id_, visages.FAMILLE)).fetchone():
        raise SessionRefusee("Cette session ne peut pas être écartée.")
    if s["etat"] in ("en_cours", "pause"):
        changer(c, id_, "arretee")
    c.execute("UPDATE session SET ecartee = ? WHERE id = ?", (ecartee, id_))


def confier(c: sqlite3.Connection, donnees: Path, id_: int, moteur_id: int, modele: str | None) -> int:
    """Un autre modèle reprend ce qui reste. Ce qui est déjà fait est gardé."""
    s = _session(c, id_)
    if s["type"] != "lier" or s["etat"] not in ("en_cours", "pause"):
        raise SessionRefusee("Il n'y a plus rien à confier.")
    reste = c.execute("SELECT DISTINCT famille_id FROM tache WHERE session_id = ? AND etat <> 'terminee'", (id_,)).fetchall()
    for t in reste:
        moteur_ou_erreur(c, donnees, moteur_id, t["famille_id"])
    with en_une_fois(c):
        nouvelle = ouvrir(c, "lier", moteur_id, modele, reglages=s["reglages"])
        c.execute("UPDATE tache SET session_id = ?, etat = 'attente', essais = 0, erreur = NULL WHERE session_id = ? AND etat <> 'terminee'",
                  (nouvelle, id_))
        c.execute("UPDATE session SET etat = 'arretee', fin = CURRENT_TIMESTAMP WHERE id = ?", (id_,))
    return nouvelle


def resumer(c: sqlite3.Connection, evenement_id: int | None = None, actives: bool = False) -> list[dict]:
    oublier_les_perdues(c)
    lignes = c.execute(
        """SELECT s.id, s.type, s.etat, s.erreur, s.ecartee, s.debut, s.modele, s.reglages, m.nom AS moteur, m.genre,
                  COUNT(t.id) AS total, SUM(t.etat = 'terminee') AS faites, SUM(t.etat = 'echouee') AS echouees,
                  group_concat(DISTINCT t.famille_id) AS familles,
                  (SELECT COUNT(*) FROM creation x WHERE x.session_id = s.id) AS creations,
                  (SELECT COUNT(*) FROM creation x WHERE x.session_id = s.id AND (x.contenu IS NOT NULL OR x.chemin IS NOT NULL)) AS creees
           FROM session s JOIN moteur m ON m.id = s.moteur_id LEFT JOIN tache t ON t.session_id = s.id
           WHERE :a = 0 OR s.etat IN ('en_cours', 'pause') GROUP BY s.id ORDER BY s.id DESC""", {"a": actives}).fetchall()
    rendus = []
    for s in lignes:
        reglages = json.loads(s["reglages"])
        if evenement_id is None or (s["type"] == "lier" and reglages.get("evenement") == evenement_id):
            comptes = ({"total": s["total"], "faites": s["faites"] or 0, "echouees": s["echouees"] or 0} if s["type"] == "lier" else
                       {"total": s["creations"], "faites": s["creees"], "echouees": len(reglages.get("echecs", {}))})
            rendus.append({**{k: s[k] for k in ("id", "type", "etat", "erreur", "debut", "modele", "moteur", "genre")}, **comptes,
                           "ecartee": bool(s["ecartee"]),
                           "familles": s["familles"].split(",") if s["familles"] else [],
                           "evenement_id": reglages.get("evenement"), "recap_id": reglages.get("recap")})
    return rendus
