"""Récaps et histoires."""
from typing import Annotated

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, StringConstraints

from recap.communs import creations, guides
from recap.domaines.recaps import recaps
from recap.domaines.visuels import films
from recap.entrees.routes.analyse import Modele
from recap.entrees.routes.commun import Base, Donnees, Langue
from recap.socle.langues import traduire

routes = APIRouter(prefix="/api")
Texte = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class FicheRecap(BaseModel):
    titre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    evenements: Annotated[list[int], Field(min_length=1)]
    a_taire: Annotated[list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]], Field(max_length=30)] | None = None  # vide = ne rien y changer


class Raconter(BaseModel):
    cibles: Annotated[list[int | None], Field(min_length=1)]  # vide = le groupe
    moteur_id: int
    modele: Modele = None
    guide_id: int
    indications: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None
    depuis: int | None = None
    a_refaire: list[str] | None = None


class Corrections(BaseModel):
    titre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    textes: dict[str, Texte]
    images: dict[str, list[int]] = {}


@routes.get("/recaps")
def lister(c: Base, evenement: int | None = None, personne: int | None = None):
    return recaps.lister(c, evenement, personne)


@routes.post("/recaps", status_code=201)
def creer(r: FicheRecap, c: Base):
    return {"id": recaps.ecrire(c, None, r.titre, sorted(set(r.evenements)), r.a_taire)}


@routes.get("/recaps/{id_}")
def ouvrir(id_: int, c: Base, langue: Langue):
    lu = recaps.ouvrir(c, id_, langue)
    versions = lambda vues: [{**v, "echec": traduire(v["echec"], langue), "moteur": traduire(v["moteur"], langue)} for v in vues]
    return {**lu, "histoires": [{**h, "nom": traduire(h["nom"], langue) if h["personne_id"] is None else h["nom"],
                                 "versions": versions(h["versions"]), "visuels": versions(h["visuels"])} for h in lu["histoires"]]}


@routes.put("/recaps/{id_}", status_code=204)
def modifier(id_: int, r: FicheRecap, c: Base):
    recaps.ecrire(c, id_, r.titre, sorted(set(r.evenements)), r.a_taire)


@routes.delete("/recaps/{id_}", status_code=204)
def supprimer(id_: int, c: Base, donnees: Donnees):
    recaps.supprimer(c, id_)
    films.nettoyer(c, donnees)


@routes.get("/evenements/{id_}/racontable")
def racontable(id_: int, c: Base):
    return {"racontable": recaps.racontable(c, id_)}


@routes.get("/tons")
def tons(c: Base, langue: Langue):
    return [guides.ton(g, langue) for g in c.execute("SELECT id, nom, contenu, fourni FROM guide WHERE type = 'ton' ORDER BY nom COLLATE NOCASE")]


class Ton(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    contenu: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=30_000)]


@routes.post("/tons", status_code=201)
def ajouter_ton(t: Ton, c: Base):
    return {"id": guides.ajouter(c, "ton", t.nom, t.contenu)}


@routes.put("/tons/{id_}", status_code=204)
def modifier_ton(id_: int, t: Ton, c: Base):
    guides.modifier(c, "ton", id_, t.nom, t.contenu)


@routes.delete("/guides/{id_}", status_code=204)
def supprimer_guide(id_: int, c: Base):
    guides.supprimer(c, id_)


@routes.post("/recaps/{id_}/histoires", status_code=201)
def raconter(id_: int, r: Raconter, requete: Request, c: Base, donnees: Donnees):
    s = recaps.raconter_histoires(c, donnees, id_, r.cibles, r.moteur_id, r.modele, r.guide_id, r.indications or None, r.depuis, r.a_refaire)
    requete.app.state.ouvriers.demarrer(s)
    return {"session": s}


@routes.get("/histoires/{id_}")
def histoire(id_: int, c: Base, langue: Langue):
    lue = recaps.lire_histoire(c, id_, langue)
    return {**lue, "scenes": [{**s, "signalements": [traduire(x, langue) for x in s["signalements"]]} for s in lue["scenes"]]}


@routes.post("/histoires/{id_}/corrections", status_code=201)
def corriger(id_: int, x: Corrections, c: Base):
    return {"id": recaps.modifier_histoire(c, id_, x.titre, x.textes, x.images)}


@routes.put("/creations/{id_}/choisie", status_code=204)
def garder(id_: int, c: Base):
    creations.garder(c, id_)
