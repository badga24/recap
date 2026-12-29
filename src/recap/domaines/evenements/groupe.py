"""Le groupe : les personnes, qui participe à quoi, et les anecdotes."""
import sqlite3
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator

from recap.communs.erreurs import Introuvable
from recap.communs.extraits import verifier_personnes
from recap.socle.base import en_une_fois

Nom = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


class FichePersonne(BaseModel):
    prenom: Nom
    nom: Nom | None = None
    accord: Literal["feminin", "masculin"] | None = None
    surnoms: Annotated[list[Nom], Field(max_length=20)] = []

    @model_validator(mode="after")
    def surnoms_utiles(self):
        """Un surnom sert à reconnaître la personne dans un texte : chacun une fois, sans répéter le prénom."""
        uniques = {s.casefold(): s for s in reversed(self.surnoms)}
        uniques.pop(self.prenom.casefold(), None)
        self.surnoms = list(reversed(uniques.values()))
        return self


class FicheAnecdote(BaseModel):
    texte: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]
    auteur_id: int | None = None  # vide = le créateur
    personnes: list[int] = []
    fichiers: list[int] = []  # la photo, la vidéo ou le document qu'elle raconte

    @field_validator("personnes", "fichiers")
    @classmethod
    def chacun_une_fois(cls, v: list[int]) -> list[int]:
        return sorted(set(v))


# ---- Personnes ----

def personnes(c: sqlite3.Connection, evenement_id: int | None = None) -> list[dict]:
    """Tout le monde, ou les participants d'un événement."""
    surnoms: dict[int, list[str]] = {}
    for a in c.execute("SELECT personne_id, texte FROM alias ORDER BY rowid"):
        surnoms.setdefault(a["personne_id"], []).append(a["texte"])
    lignes = c.execute(
        """SELECT id, prenom, nom, accord FROM personne
           WHERE :e IS NULL OR id IN (SELECT personne_id FROM participation WHERE evenement_id = :e)
           ORDER BY prenom COLLATE NOCASE, nom COLLATE NOCASE, id""", {"e": evenement_id})
    return [{**dict(p), "surnoms": surnoms.get(p["id"], [])} for p in lignes]


def en_images(c: sqlite3.Connection, evenement_id: int | None = None) -> list[dict]:
    """Tout le monde, ou les participants d'un événement, avec leur nombre d'images et leur visage le plus grand.
    Avec un événement, tout vient de lui. Si aucun visage n'y est repéré, « photo » : une de ses photos où on a placé la personne."""
    images = dict(c.execute("SELECT personne_id, COUNT(*) FROM album WHERE :e IS NULL OR evenement_id = :e GROUP BY 1", {"e": evenement_id}).fetchall())
    visages = dict(c.execute(
        """SELECT qui, id FROM (
             SELECT a.id, COALESCE(a.personne_id, g.personne_id) AS qui,
                    ROW_NUMBER() OVER (PARTITION BY COALESCE(a.personne_id, g.personne_id)
                                       ORDER BY a.largeur * a.hauteur DESC, a.id) AS rang
             FROM apparition a JOIN extrait e ON e.id = a.extrait_id JOIN fichier f ON f.id = e.fichier_id
             LEFT JOIN grappe g ON g.id = a.grappe_id LEFT JOIN session s ON s.id = a.session_id
             WHERE a.x IS NOT NULL AND IFNULL(s.ecartee, 0) = 0 AND (:e IS NULL OR f.evenement_id = :e))
           WHERE rang = 1 AND qui IS NOT NULL""", {"e": evenement_id}).fetchall())
    siens = [{**p, "nb_images": images.get(p["id"], 0), "visage": visages.get(p["id"])} for p in personnes(c, evenement_id)]
    if evenement_id is None:
        return siens
    photos = {f["personne_id"]: {"id": f["id"], "marque": f["marque"]} for f in c.execute(
        """SELECT a.personne_id, MIN(f.id) AS id, substr(f.empreinte, 1, 12) AS marque FROM album a JOIN fichier f ON f.id = a.fichier_id
           WHERE a.evenement_id = ? GROUP BY 1""", (evenement_id,))}
    return [{**p, "photo": photos.get(p["id"]) if p["visage"] is None else None} for p in siens]


def tout_le_monde(c: sqlite3.Connection) -> list[dict]:
    evenements = dict(c.execute("SELECT personne_id, COUNT(*) FROM participation GROUP BY 1").fetchall())
    return [{**p, "nb_evenements": evenements.get(p["id"], 0)} for p in en_images(c)]


def fiche(c: sqlite3.Connection, id_: int) -> dict:
    """La personne, ses événements, son album et ses anecdotes, tous événements confondus."""
    personne = next((p for p in tout_le_monde(c) if p["id"] == id_), None)
    if not personne:
        raise Introuvable("Cette personne n'existe pas.")
    evenements = c.execute(
        """SELECT e.id, e.nom, e.debut, e.fin,
                  (SELECT COUNT(*) FROM album a WHERE a.evenement_id = e.id AND a.personne_id = p.personne_id) AS nb_images
           FROM participation p JOIN evenement e ON e.id = p.evenement_id
           WHERE p.personne_id = ? ORDER BY e.debut DESC, e.id DESC""", (id_,))
    album = c.execute(
        """SELECT a.fichier_id AS id, a.evenement_id, a.mime_type, a.pris_le, a.premier_ms, f.nom_origine AS nom,
                  substr(f.empreinte, 1, 12) AS marque
           FROM album a JOIN fichier f ON f.id = a.fichier_id
           WHERE a.personne_id = ? ORDER BY a.pris_le IS NULL, a.pris_le, a.fichier_id""", (id_,))
    siennes = c.execute(
        """SELECT a.id, a.texte, a.evenement_id, e.nom AS evenement FROM anecdote a
           JOIN anecdote_personne ap ON ap.anecdote_id = a.id LEFT JOIN evenement e ON e.id = a.evenement_id
           WHERE ap.personne_id = ? ORDER BY a.id DESC""", (id_,))
    return {**personne, "evenements": [dict(e) for e in evenements], "album": [dict(f) for f in album],
            "anecdotes": [dict(a) for a in siennes]}


def creer_participant(c: sqlite3.Connection, evenement_id: int, p: FichePersonne) -> int:
    with en_une_fois(c):
        id_ = c.execute("INSERT INTO personne(prenom, nom, accord) VALUES (?, ?, ?)",
                        (p.prenom, p.nom, p.accord)).lastrowid
        _ecrire_surnoms(c, id_, p.surnoms)
        c.execute("INSERT INTO participation(evenement_id, personne_id) VALUES (?, ?)", (evenement_id, id_))
    return id_


def modifier_personne(c: sqlite3.Connection, id_: int, p: FichePersonne) -> None:
    with en_une_fois(c):
        if not c.execute("UPDATE personne SET prenom = ?, nom = ?, accord = ? WHERE id = ?",
                         (p.prenom, p.nom, p.accord, id_)).rowcount:
            raise Introuvable("Cette personne n'existe pas.")
        c.execute("DELETE FROM alias WHERE personne_id = ?", (id_,))
        _ecrire_surnoms(c, id_, p.surnoms)


def _ecrire_surnoms(c: sqlite3.Connection, id_: int, surnoms: list[str]) -> None:
    c.executemany("INSERT INTO alias(personne_id, texte) VALUES (?, ?)", [(id_, s) for s in surnoms])


def supprimer_personne(c: sqlite3.Connection, id_: int) -> None:
    with en_une_fois(c):
        # Placée à la main, sans visage repéré : sans elle, l'apparition et ses liens ne désignent plus personne.
        c.execute("DELETE FROM apparition WHERE personne_id = ? AND x IS NULL", (id_,))
        if not c.execute("DELETE FROM personne WHERE id = ?", (id_,)).rowcount:
            raise Introuvable("Cette personne n'existe pas.")


def inscrire(c: sqlite3.Connection, evenement_id: int, personne_id: int) -> None:
    with en_une_fois(c):
        verifier_personnes(c, {personne_id})
        c.execute("INSERT OR IGNORE INTO participation(evenement_id, personne_id) VALUES (?, ?)",
                  (evenement_id, personne_id))


def desinscrire(c: sqlite3.Connection, evenement_id: int, personne_id: int) -> None:
    """La personne reste dans Recap, et dans les anecdotes qui la concernent."""
    c.execute("DELETE FROM participation WHERE evenement_id = ? AND personne_id = ?", (evenement_id, personne_id))


# ---- Anecdotes ----

def anecdotes(c: sqlite3.Connection, evenement_id: int) -> list[dict]:
    concernees: dict[int, list[dict]] = {}
    for p in c.execute(
            """SELECT ap.anecdote_id, p.id, p.prenom, p.nom
               FROM anecdote a JOIN anecdote_personne ap ON ap.anecdote_id = a.id JOIN personne p ON p.id = ap.personne_id
               WHERE a.evenement_id = ? ORDER BY p.prenom COLLATE NOCASE, p.id""", (evenement_id,)):
        concernees.setdefault(p["anecdote_id"], []).append({k: p[k] for k in ("id", "prenom", "nom")})
    racontes: dict[int, list[int]] = {}
    for f in c.execute("SELECT * FROM anecdote_fichier ORDER BY fichier_id"):
        racontes.setdefault(f["anecdote_id"], []).append(f["fichier_id"])
    return [
        {"id": a["id"], "texte": a["texte"], "extrait_id": a["extrait_id"], "personnes": concernees.get(a["id"], []), "fichiers": racontes.get(a["id"], []),
         "auteur": a["auteur_id"] and {"id": a["auteur_id"], "prenom": a["prenom"], "nom": a["nom"]}}
        for a in c.execute(
            """SELECT a.id, a.texte, a.auteur_id, p.prenom, p.nom, e.id AS extrait_id
               FROM anecdote a JOIN extrait e ON e.anecdote_id = a.id AND e.ordre = 0 LEFT JOIN personne p ON p.id = a.auteur_id
               WHERE a.evenement_id = ? ORDER BY a.id DESC""", (evenement_id,))]


def creer_anecdote(c: sqlite3.Connection, evenement_id: int | None, a: FicheAnecdote) -> int:
    with en_une_fois(c):
        verifier_personnes(c, _citees(a))
        id_ = c.execute("INSERT INTO anecdote(evenement_id, texte, auteur_id) VALUES (?, ?, ?)",
                        (evenement_id, a.texte, a.auteur_id)).lastrowid
        _ecrire_concernees(c, id_, a.personnes)
        _ecrire_racontes(c, id_, evenement_id, a.fichiers)
        _ecrire_extrait(c, id_, a.texte)
    return id_


def modifier_anecdote(c: sqlite3.Connection, id_: int, a: FicheAnecdote) -> None:
    with en_une_fois(c):
        avant = c.execute("SELECT texte, evenement_id FROM anecdote WHERE id = ?", (id_,)).fetchone()
        if not avant:
            raise Introuvable("Cette anecdote n'existe pas.")
        verifier_personnes(c, _citees(a))
        c.execute("UPDATE anecdote SET texte = ?, auteur_id = ? WHERE id = ?", (a.texte, a.auteur_id, id_))
        # Ajouter avant de retirer : la base refuse de détacher la dernière personne d'une anecdote sans événement.
        _ecrire_concernees(c, id_, a.personnes)
        for p in c.execute("SELECT personne_id FROM anecdote_personne WHERE anecdote_id = ?", (id_,)).fetchall():
            if p["personne_id"] not in a.personnes:
                c.execute("DELETE FROM anecdote_personne WHERE anecdote_id = ? AND personne_id = ?",
                          (id_, p["personne_id"]))
        c.execute("DELETE FROM anecdote_fichier WHERE anecdote_id = ?", (id_,))
        _ecrire_racontes(c, id_, avant["evenement_id"], a.fichiers)
        if avant["texte"] != a.texte:  # les liens relevés sur l'ancien texte ne valent plus
            c.execute("DELETE FROM extrait WHERE anecdote_id = ?", (id_,))
            _ecrire_extrait(c, id_, a.texte)


def supprimer_anecdote(c: sqlite3.Connection, id_: int) -> None:
    if not c.execute("DELETE FROM anecdote WHERE id = ?", (id_,)).rowcount:
        raise Introuvable("Cette anecdote n'existe pas.")


def _citees(a: FicheAnecdote) -> set[int]:
    return {*a.personnes, *([] if a.auteur_id is None else [a.auteur_id])}


def _ecrire_concernees(c: sqlite3.Connection, id_: int, ids: list[int]) -> None:
    c.executemany("INSERT OR IGNORE INTO anecdote_personne(anecdote_id, personne_id) VALUES (?, ?)",
                  [(id_, p) for p in ids])


def _ecrire_racontes(c: sqlite3.Connection, id_: int, evenement_id: int | None, fichiers: list[int]) -> None:
    """Des fichiers du même événement qu'elle."""
    for f in fichiers:
        if not c.execute("INSERT INTO anecdote_fichier SELECT ?, id FROM fichier WHERE id = ? AND evenement_id = ?", (id_, f, evenement_id)).rowcount:
            raise Introuvable("Un de ces fichiers n'existe plus. Recharge la page.")


def _ecrire_extrait(c: sqlite3.Connection, id_: int, texte: str) -> None:
    """Le texte d'origine, prénoms compris : ils sont masqués au moment de l'envoi à un modèle."""
    c.execute("INSERT INTO extrait(anecdote_id, type, texte) VALUES (?, 'texte', ?)", (id_, texte))
