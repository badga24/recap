"""Les sessions : un passage avec un modèle. File d'attente, pause, reprise, changement de modèle.

Une tâche est enregistrée en une fois ou pas du tout. Après un arrêt, ce qui était en cours retourne en attente.
"""
import json
import logging
import sqlite3
import threading
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path

from recap import moteurs
from recap.communs import creations, modeles
from recap.communs.contrat import ReponseRefusee
from recap.communs.erreurs import Introuvable, SessionRefusee
from recap.moteurs import Appel, ErreurMoteur
from recap.socle import base
from recap.socle.base import en_une_fois
from recap.socle.catalogue import VISION
from recap.socle.systeme import Eveil

ESSAIS = 3  # une réponse refusée est redemandée 2 fois au plus
PERDUE_APRES = "-10 minutes"
_ERREURS_MAX = 3


# ---- Lancer ----

EN_DIRECT = {"deduire_marque", "decrire_lien", "essayer_photos", "essayer_textes"}  # le créateur attend la réponse : une IA reliée par MCP, que l'app ne peut pas appeler, ne convient pas


def savoir_faire(famille: sqlite3.Row) -> str:
    """Ce qu'un modèle doit savoir faire pour cette famille. Un lien du créateur demande de regarder une image, ou de lire un texte."""
    return famille["id"] if not famille["perso"] else "activites" if famille["type_extrait"] == "image" else "textes"


def moteur_ou_erreur(c: sqlite3.Connection, donnees: Path, id_: int, travail: str, modele: str | None = None) -> sqlite3.Row:
    """Le moteur, s'il peut faire ce travail maintenant avec ce modèle. Un modèle absent de sa liste est accepté : c'est lui qui dira s'il ne sait pas faire."""
    m = c.execute("SELECT * FROM moteur WHERE id = ? AND actif = 1", (id_,)).fetchone()
    if not m:
        raise Introuvable("Ce modèle n'existe plus.")
    famille = c.execute("SELECT id, type_extrait, perso FROM famille WHERE id = ?", (travail,)).fetchone()
    besoin = savoir_faire(famille) if famille else travail
    if not c.execute("SELECT 1 FROM capacite WHERE moteur_id = ? AND travail = ?", (id_, besoin)).fetchone():
        raise SessionRefusee(f"{m['nom']} ne sait pas faire ce travail.")
    pret, manque = moteurs.etat(m, donnees)
    if not pret:
        raise SessionRefusee(f"{m['nom']} : {manque.lower()}.")
    if m["genre"] == "api" and not modele:
        raise SessionRefusee("Il faut choisir un modèle pour ce service.")
    if besoin in VISION and any(x.nom == modele and not x.images for x in modeles.lister(c, m)):
        raise SessionRefusee(f"{modele} ne regarde pas les photos.")
    return m


def par_defaut(c: sqlite3.Connection, lus: list[dict]) -> dict[str, tuple[int, str | None]]:
    """Travail -> le moteur et le modèle proposés d'avance : les derniers utilisés pour ce travail, sinon pour un travail voisin.

    Voisin : qui reçoit aussi des photos, ou aussi seulement des textes. Un fournisseur qui n'a jamais reçu de photos n'est pas proposé pour elles,
    et chez Ollama, un modèle en ligne ne profite pas de ce qui a été confié à un modèle de l'ordinateur.
    Avant lui, un modèle spécialisé de l'app ; à défaut, un modèle qui reste sur l'ordinateur ; sinon rien, et le créateur choisit.
    """
    connus = {m["id"]: m for m in c.execute("SELECT * FROM moteur")}
    photos = {f["id"] for f in c.execute("SELECT id FROM famille WHERE type_extrait = 'image'")} | {"essayer_photos"}
    # Quand chacun a servi, pour un travail (son nom) et pour ses voisins (reçoit-il des photos ?).
    fournisseur: dict[tuple[int, bool, str | bool], int] = {}
    precis: dict[tuple[int, str | None, str | bool], int] = {}
    for u in c.execute("""SELECT s.moteur_id, s.modele, CASE s.type WHEN 'lier' THEN t.famille_id ELSE s.type END AS travail, MAX(s.id) AS quand
                          FROM session s LEFT JOIN tache t ON t.session_id = s.id WHERE s.ecartee = 0 GROUP BY 1, 2, 3 ORDER BY 4"""):
        for quoi in (u["travail"], u["travail"] in photos) if u["travail"] else ():
            fournisseur[u["moteur_id"], moteurs.en_ligne(connus[u["moteur_id"]], u["modele"]), quoi] = u["quand"]
            precis[u["moteur_id"], u["modele"], quoi] = u["quand"]

    def rang(choix: tuple[dict, int], travail: str) -> tuple:
        m, place = choix
        x, voisin = m["modeles"][place], travail in photos
        return (fournisseur.get((m["id"], x["en_ligne"], travail), 0), m["genre"] == "local", fournisseur.get((m["id"], x["en_ligne"], voisin), 0), not x["en_ligne"],
                precis.get((m["id"], x["nom"], travail), 0), precis.get((m["id"], x["nom"], voisin), 0), -m["id"], -place)

    choisis = {}
    for travail in {t for m in lus for t in m["travaux"]}:
        capables = [(m, place) for m in lus if m["pret"] and not (m["genre"] == "mcp" and travail in EN_DIRECT)
                    for place, x in enumerate(m["modeles"]) if travail in x["travaux"]]
        if capables and any(rang(choix := max(capables, key=lambda x: rang(x, travail)), travail)[:4]):
            m, place = choix
            choisis[travail] = (m["id"], m["modeles"][place]["nom"])
    return choisis


def noter(c: sqlite3.Connection, type_: str, moteur_id: int, modele: str | None) -> None:
    """Un travail fait en direct laisse une seule trace : quelle IA a servi, pour la proposer la prochaine fois."""
    dernier = c.execute("SELECT type, moteur_id, modele FROM session ORDER BY id DESC LIMIT 1").fetchone()
    if not dernier or tuple(dernier) != (type_, moteur_id, modele):
        s = ouvrir(c, type_, moteur_id, modele, etat="terminee")
        c.execute("UPDATE session SET fin = CURRENT_TIMESTAMP WHERE id = ?", (s,))


def ouvrir(c: sqlite3.Connection, type_: str, moteur_id: int, modele: str | None = None, **reste) -> int:
    champs = {"type": type_, "moteur_id": moteur_id, "modele": modele, **reste}
    return c.execute(f"INSERT INTO session({', '.join(champs)}) VALUES ({', '.join('?' * len(champs))})", tuple(champs.values())).lastrowid


# ---- Faire avancer ----

ATTENDRE, FINI, SUITE = creations.ATTENDRE, creations.FINI, "suite"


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


def mesurer(c: sqlite3.Connection, moteur_id: int, travaux: list[str], ms: float) -> None:
    """La vitesse sur cet appareil, lissée : elle sert aux estimations."""
    c.executemany(
        """UPDATE capacite SET ms_par_unite = CAST(CASE WHEN ms_par_unite IS NULL THEN ? ELSE ms_par_unite * 0.8 + ? * 0.2 END AS INTEGER),
             mesure_le = CURRENT_TIMESTAMP WHERE moteur_id = ? AND travail = ?""", [(ms, ms, moteur_id, t) for t in travaux])


# Chaque domaine ajoute ici ce qu'il sait faire, par type de session : une étape de travail, ce qui suit la fin,
# et ce qui se fait dès que le travail s'arrête, même en pause.
PAS: dict[str, Callable[[Contexte], str]] = {}
APRES: dict[str, Callable[[sqlite3.Connection, int], None]] = {}
A_L_ARRET: dict[str, Callable[[Contexte], None]] = {}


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
            automatiques = [s["id"] for s in c.execute("SELECT id FROM session WHERE etat = 'en_cours' AND json_extract(reglages, '$.auto') ORDER BY id")]
        for s in automatiques:  # personne ne les a demandées : personne n'a à les reprendre
            self.demarrer(s)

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
                mettre_en_pause(c, session_id, str(e))
            except Exception:
                logging.exception("Session %s interrompue", session_id)
                mettre_en_pause(c, session_id, "Une erreur inattendue a interrompu le travail. Le détail est dans recap.log.")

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
        if session["type"] in A_L_ARRET:
            A_L_ARRET[session["type"]](x)


def finir(c: sqlite3.Connection, session_id: int) -> None:
    type_ = c.execute("SELECT type FROM session WHERE id = ?", (session_id,)).fetchone()["type"]
    if c.execute("UPDATE session SET etat = 'terminee', fin = CURRENT_TIMESTAMP, erreur = NULL WHERE id = ? AND etat = 'en_cours'",
                 (session_id,)).rowcount and type_ in APRES:
        APRES[type_](c, session_id)


def mettre_en_pause(c: sqlite3.Connection, session_id: int, erreur: str | None) -> None:
    c.execute("UPDATE session SET etat = 'pause', erreur = ? WHERE id = ? AND etat = 'en_cours'", (erreur, session_id))


def _reprendre_apres_arret(c: sqlite3.Connection) -> None:
    c.execute("""UPDATE session SET etat = 'pause' WHERE etat = 'en_cours' AND json_extract(reglages, '$.auto') IS NULL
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

def lire(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    if not (s := c.execute("SELECT * FROM session WHERE id = ?", (id_,)).fetchone()):
        raise Introuvable("Cette session n'existe plus.")
    return s


def changer(c: sqlite3.Connection, id_: int, vers: str) -> None:
    depuis = {"pause": ("en_cours",), "en_cours": ("pause",), "arretee": ("en_cours", "pause")}[vers]
    if lire(c, id_)["etat"] not in depuis:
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


def resumer(c: sqlite3.Connection, evenement_id: int | None = None, actives: bool = False) -> list[dict]:
    oublier_les_perdues(c)
    lignes = c.execute(
        """SELECT s.id, s.type, s.etat, s.erreur, s.ecartee, s.debut, s.modele, s.guide_id, s.reglages, m.nom AS moteur, m.genre,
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
            rendus.append({**{k: s[k] for k in ("id", "type", "etat", "erreur", "debut", "modele", "guide_id", "moteur", "genre")}, **comptes,
                           "ecartee": bool(s["ecartee"]), "auto": bool(reglages.get("auto")),
                           "familles": s["familles"].split(",") if s["familles"] else [],
                           "evenement_id": reglages.get("evenement"), "recap_id": reglages.get("recap"), "scene_id": reglages.get("scene")})
    return rendus
