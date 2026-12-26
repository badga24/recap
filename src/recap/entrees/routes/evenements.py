"""Événements, fichiers, personnes, anecdotes, et liens relevés à la main."""
import errno
import sqlite3
from datetime import date
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints, model_validator

from recap.communs.extraits import chemin_image
from recap.domaines.evenements import groupe, liens, matiere, sur_mesure
from recap.domaines.visuels import films
from recap.entrees.routes.commun import Base, Donnees, Langue
from recap.socle import images
from recap.socle.langues import traduire

routes = APIRouter(prefix="/api")
GARDER = {"Cache-Control": "private, max-age=31536000, immutable"}


class FicheEvenement(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    debut: date | None = None
    fin: date | None = None

    @model_validator(mode="after")
    def dates_dans_l_ordre(self):
        if self.debut and self.fin and self.fin < self.debut:
            raise ValueError("La fin est avant le début.")
        return self

    def valeurs(self) -> tuple:
        return self.nom, self.debut and self.debut.isoformat(), self.fin and self.fin.isoformat()


# ---- Événements ----

@routes.get("/evenements")
def evenements(c: Base):
    """La couverture est la première image de l'événement, s'il en a une."""
    lus = c.execute(
        """SELECT e.id, e.nom, e.debut, e.fin,
                  (SELECT COUNT(*) FROM fichier f WHERE f.evenement_id = e.id) AS nb_fichiers,
                  v.id AS vue, substr(v.empreinte, 1, 12) AS marque
           FROM evenement e LEFT JOIN fichier v ON v.id = (
             SELECT f.id FROM fichier f JOIN extrait x ON x.fichier_id = f.id AND x.type = 'image'
             WHERE f.evenement_id = e.id ORDER BY f.pris_le IS NULL, f.pris_le, f.id LIMIT 1)
           ORDER BY e.debut DESC, e.id DESC""")
    return [{**{n: e[n] for n in ("id", "nom", "debut", "fin", "nb_fichiers")},
             "couverture": {"id": e["vue"], "marque": e["marque"]} if e["vue"] else None} for e in lus]


@routes.post("/evenements", status_code=201)
def creer_evenement(e: FicheEvenement, c: Base):
    return {"id": c.execute("INSERT INTO evenement(nom, debut, fin) VALUES (?, ?, ?)", e.valeurs()).lastrowid}


def evenement_ou_404(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    e = c.execute("SELECT id, nom, debut, fin FROM evenement WHERE id = ?", (id_,)).fetchone()
    if not e:
        raise HTTPException(404, "Cet événement n'existe pas.")
    return e


@routes.get("/evenements/{id_}")
def evenement(id_: int, c: Base):
    fichiers = c.execute(
        """SELECT f.id, f.nom_origine AS nom, f.mime_type, f.taille, f.pris_le, f.duree_ms,
                  substr(f.empreinte, 1, 12) AS marque, group_concat(e.id) AS extraits
           FROM fichier f LEFT JOIN extrait e ON e.fichier_id = f.id
           WHERE f.evenement_id = ? GROUP BY f.id ORDER BY f.pris_le IS NULL, f.pris_le, f.id""", (id_,)).fetchall()
    nb = liens.compter(c, id_)
    lus = [{**dict(f), "extraits": sorted(map(int, f["extraits"].split(","))) if f["extraits"] else []} for f in fichiers]
    return {**evenement_ou_404(c, id_),
            "fichiers": [{**f, "nb_liens": sum(nb.get(e, 0) for e in f["extraits"])} for f in lus],
            "participants": groupe.participants(c, id_),
            "consignes": groupe.consignes(c, id_),
            "anecdotes": [{**a, "nb_liens": nb.get(a["extrait_id"], 0)} for a in groupe.anecdotes(c, id_)]}


@routes.put("/evenements/{id_}", status_code=204)
def modifier_evenement(id_: int, e: FicheEvenement, c: Base):
    evenement_ou_404(c, id_)
    c.execute("UPDATE evenement SET nom = ?, debut = ?, fin = ? WHERE id = ?", (*e.valeurs(), id_))


@routes.get("/evenements/{id_}/perte")
def perte(id_: int, c: Base):
    """Ce qui disparaît avec l'événement, à montrer avant de le supprimer."""
    evenement_ou_404(c, id_)
    fichiers, liens_, histoires = c.execute(
        """SELECT (SELECT COUNT(*) FROM fichier WHERE evenement_id = :e),
                  (SELECT COUNT(*) FROM lien l JOIN extrait x ON x.id = l.extrait_id JOIN fichier f ON f.id = x.fichier_id
                   WHERE f.evenement_id = :e AND l.retire = 0),
                  (SELECT COUNT(DISTINCT cl.creation_id) FROM creation_lien cl JOIN creation cr ON cr.id = cl.creation_id
                   JOIN lien l ON l.id = cl.lien_id JOIN extrait x ON x.id = l.extrait_id
                   JOIN fichier f ON f.id = x.fichier_id WHERE f.evenement_id = :e AND cr.choisie = 1)""",
        {"e": id_}).fetchone()
    return {"fichiers": fichiers, "liens": liens_, "histoires": histoires}


@routes.delete("/evenements/{id_}", status_code=204)
def supprimer_evenement(id_: int, c: Base, donnees: Donnees):
    if not matiere.supprimer_evenement(c, donnees, id_):
        raise HTTPException(404, "Cet événement n'existe pas.")


@routes.post("/evenements/{id_}/consignes", status_code=201)
def creer_consigne(id_: int, f: groupe.FicheConsigne, c: Base):
    evenement_ou_404(c, id_)
    return {"id": groupe.creer_consigne(c, id_, f)}


@routes.delete("/consignes/{id_}", status_code=204)
def supprimer_consigne(id_: int, c: Base):
    groupe.supprimer_consigne(c, id_)


# ---- Personnes ----

@routes.get("/personnes")
def personnes(c: Base):
    return groupe.personnes(c)


@routes.get("/personnes/{id_}")
def personne(id_: int, c: Base):
    return groupe.fiche(c, id_)


@routes.post("/evenements/{id_}/participants", status_code=201)
def creer_participant(id_: int, p: groupe.FichePersonne, c: Base):
    evenement_ou_404(c, id_)
    return {"id": groupe.creer_participant(c, id_, p)}


@routes.put("/evenements/{id_}/participants/{personne_id}", status_code=204)
def inscrire(id_: int, personne_id: int, c: Base):
    evenement_ou_404(c, id_)
    groupe.inscrire(c, id_, personne_id)


@routes.delete("/evenements/{id_}/participants/{personne_id}", status_code=204)
def desinscrire(id_: int, personne_id: int, c: Base):
    groupe.desinscrire(c, id_, personne_id)


@routes.put("/personnes/{id_}", status_code=204)
def modifier_personne(id_: int, p: groupe.FichePersonne, c: Base):
    groupe.modifier_personne(c, id_, p)


@routes.delete("/personnes/{id_}", status_code=204)
def supprimer_personne(id_: int, c: Base, donnees: Donnees):
    groupe.supprimer_personne(c, id_)
    films.nettoyer(c, donnees)


# ---- Anecdotes ----

@routes.post("/evenements/{id_}/anecdotes", status_code=201)
def creer_anecdote(id_: int, a: groupe.FicheAnecdote, c: Base):
    evenement_ou_404(c, id_)
    return {"id": groupe.creer_anecdote(c, id_, a)}


@routes.post("/personnes/{id_}/anecdotes", status_code=201)
def creer_anecdote_sans_evenement(id_: int, a: groupe.FicheAnecdote, c: Base):
    return {"id": groupe.creer_anecdote(c, None, a.model_copy(update={"personnes": sorted({*a.personnes, id_})}))}


@routes.put("/anecdotes/{id_}", status_code=204)
def modifier_anecdote(id_: int, a: groupe.FicheAnecdote, c: Base):
    groupe.modifier_anecdote(c, id_, a)


@routes.delete("/anecdotes/{id_}", status_code=204)
def supprimer_anecdote(id_: int, c: Base):
    groupe.supprimer_anecdote(c, id_)


# ---- Liens relevés à la main ----

@routes.get("/familles")
def familles(c: Base, langue: Langue):
    return [{**f, "nom": traduire(f["nom"], langue), "types": [{**t, "libelle": traduire(t["libelle"], langue)} for t in f["types"]]}
            for f in liens.catalogue(c)]


# ---- Liens ajoutés par le créateur ----

@routes.get("/liens-sur-mesure")
def liens_sur_mesure(c: Base):
    return sur_mesure.lister(c)


@routes.post("/liens-sur-mesure", status_code=201)
def ajouter_lien_sur_mesure(f: sur_mesure.Fiche, c: Base):
    return {"id": sur_mesure.ajouter(c, f)}


class Demande(BaseModel):
    echange: Annotated[list[sur_mesure.Message], Field(min_length=1, max_length=40)]
    fiche: sur_mesure.Fiche | None = None  # celle du moment, avec ses retouches
    fige: bool = False  # il a déjà servi : où il se cherche et ce qu'il précise ne changent plus
    moteur_id: int
    modele: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None = None


@routes.post("/liens-sur-mesure/proposition")
def proposer_lien_sur_mesure(d: Demande, c: Base, donnees: Donnees):
    return sur_mesure.proposer(c, donnees, d.echange, d.fiche, d.fige, d.moteur_id, d.modele)


@routes.put("/liens-sur-mesure/{id_}", status_code=204)
def modifier_lien_sur_mesure(id_: str, f: sur_mesure.Fiche, c: Base):
    sur_mesure.modifier(c, id_, f)


@routes.delete("/liens-sur-mesure/{id_}", status_code=204)
def supprimer_lien_sur_mesure(id_: str, c: Base):
    sur_mesure.supprimer(c, id_)


@routes.get("/evenements/{id_}/extraits")
def extraits(id_: int, c: Base):
    """Tout ce qu'on peut relever, dans l'ordre de la page de l'événement."""
    evenement_ou_404(c, id_)
    return liens.extraits(c, id_)


@routes.get("/extraits/{id_}")
def extrait(id_: int, c: Base):
    return liens.ouvrir(c, id_)


@routes.get("/extraits/{id_}/image")
def image_extrait(id_: int, c: Base, donnees: Donnees, cote: Annotated[int, Query(ge=64, le=2400)] = 1600):
    chemin = chemin_image(c, donnees, id_)
    return Response(images.en_jpeg(images.lire(chemin, cote)), media_type="image/jpeg", headers=GARDER)


@routes.put("/extraits/{id_}/personnes/{personne_id}", status_code=204)
def placer(id_: int, personne_id: int, c: Base):
    liens.placer(c, id_, personne_id)


@routes.delete("/extraits/{id_}/personnes/{personne_id}", status_code=204)
def enlever(id_: int, personne_id: int, c: Base):
    liens.enlever(c, id_, personne_id)


@routes.post("/extraits/{id_}/liens", status_code=201)
def creer_lien(id_: int, f: liens.FicheLien, c: Base):
    return {"id": liens.creer(c, id_, f)}


@routes.delete("/liens/{id_}", status_code=204)
def retirer_lien(id_: int, c: Base):
    liens.retirer(c, id_)


# ---- Fichiers ----

def fichier_ou_404(c: sqlite3.Connection, donnees: Path, id_: int) -> sqlite3.Row:
    f = c.execute("SELECT chemin, mime_type FROM fichier WHERE id = ?", (id_,)).fetchone()
    if not f or not (donnees / f["chemin"]).is_file():
        raise HTTPException(404, "Ce fichier n'existe pas.")
    return f


@routes.post("/evenements/{id_}/fichiers", status_code=201)
async def deposer(id_: int, nom: Annotated[str, Query(min_length=1, max_length=255)],
                  requete: Request, reponse: Response, c: Base, donnees: Donnees):
    """Un fichier par requête : son contenu est le corps, sans enveloppe."""
    evenement_ou_404(c, id_)
    try:
        recu, empreinte = await matiere.recevoir(requete.stream(), donnees)
        fichier, doublon = await run_in_threadpool(matiere.ranger, c, donnees, id_, recu, empreinte, nom)
    except matiere.FichierRefuse as e:
        raise HTTPException(415, str(e)) from e
    except OSError as e:
        if e.errno != errno.ENOSPC:
            raise
        raise HTTPException(507, "Il n'y a plus de place sur le disque.") from e
    if doublon:
        reponse.status_code = 200
    return {"id": fichier, "doublon": doublon}


@routes.get("/fichiers/{id_}")
def original(id_: int, c: Base, donnees: Donnees):
    f = fichier_ou_404(c, donnees, id_)
    return FileResponse(donnees / f["chemin"], media_type=f["mime_type"])


@routes.get("/fichiers/{id_}/vignette")
def vignette(id_: int, c: Base, donnees: Donnees):
    """La photo en petit, ou la première image d'une vidéo."""
    fichier_ou_404(c, donnees, id_)
    extrait = c.execute("SELECT id FROM extrait WHERE fichier_id = ? AND type = 'image' ORDER BY ordre", (id_,)).fetchone()
    if not extrait:
        raise HTTPException(404, "Pas de vignette pour ce fichier.")
    # Un numéro peut resservir après une suppression : l'interface ajoute l'empreinte à l'adresse.
    return Response(matiere.vignette(chemin_image(c, donnees, extrait["id"])), media_type="image/jpeg", headers=GARDER)


@routes.delete("/fichiers/{id_}", status_code=204)
def supprimer_fichier(id_: int, c: Base, donnees: Donnees):
    if not matiere.supprimer(c, donnees, id_):
        raise HTTPException(404, "Ce fichier n'existe pas.")
