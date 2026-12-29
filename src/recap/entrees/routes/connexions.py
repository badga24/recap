"""Relier une IA, ouvrir l'adresse en ligne, partager un visuel."""
import json
import shutil
import sys
from typing import Annotated, Literal

from fastapi import APIRouter, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StringConstraints

from recap.communs import creations
from recap.domaines.connexions import connexions
from recap.entrees import exterieur, mcp
from recap.entrees.exterieur import OuvertureImpossible
from recap.entrees.routes.commun import ICI, Base, Donnees
from recap.socle import base, systeme

routes = APIRouter(prefix="/api")
TAILLE_MAX = 2 * 1024 * 1024


def routes_mcp(en_ligne: bool) -> APIRouter:
    """La même porte sur les deux serveurs, chacun avec ses propres accès."""
    r = APIRouter(dependencies=[] if en_ligne else [ICI])

    @r.post("/mcp/{jeton}")
    async def recevoir(jeton: str, requete: Request):
        corps = bytearray()
        async for morceau in requete.stream():
            corps += morceau
            if len(corps) > TAILLE_MAX:
                return Response(status_code=413)
        return await run_in_threadpool(_traiter, requete, jeton, bytes(corps), en_ligne)

    @r.get("/mcp/{jeton}")
    def pas_de_flux(jeton: str):
        return Response(status_code=405, headers={"Allow": "POST"})  # permis par le protocole : tout passe par des réponses simples
    return r


def _traiter(requete: Request, jeton: str, corps: bytes, en_ligne: bool) -> Response:
    c = base.connecter(requete.app.state.base)
    try:
        if not (connexion := connexions.trouver(c, jeton, en_ligne)):
            return Response(status_code=404)
        try:
            message = json.loads(corps)
        except ValueError:
            return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON illisible."}}, status_code=400)
        reponse = mcp.repondre(mcp.Acces(c, requete.app.state.donnees, connexion), message)
        return Response(status_code=202) if reponse is None else JSONResponse(reponse)
    finally:
        c.close()


class Relier(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    en_ligne: bool = False
    voir_images: bool = False
    jours: Literal[1, 7, 30] | None = None


@routes.get("/connexions")
def lister(requete: Request, c: Base):
    return {"connexions": connexions.lister(c), "exterieur": requete.app.state.exterieur.etat(),
            "apps": [n for n, p in (("Claude Code", "claude"), ("Codex", "codex"), ("Antigravity", "antigravity")) if systeme.trouver(p)]}


@routes.post("/connexions", status_code=201, dependencies=[ICI])
def relier(x: Relier, requete: Request, c: Base):
    """L'adresse contient le jeton : elle n'est montrée qu'une fois."""
    dehors = requete.app.state.exterieur.etat()
    if x.en_ligne and not dehors["ouverte"]:
        raise OuvertureImpossible("Ouvre d'abord l'adresse en ligne.")
    id_, jeton = connexions.relier(c, x.nom, x.en_ligne, x.voir_images, x.jours or (7 if x.en_ligne else None))
    adresse = f"{dehors['adresse'] if x.en_ligne else f'http://127.0.0.1:{requete.app.state.port}'}/mcp/{jeton}"
    return {"id": id_, "adresse": adresse, "programme": [*_programme(), "--mcp", adresse]}


def _programme() -> list[str]:
    if getattr(sys, "frozen", False):
        return [sys.executable]
    return [p] if (p := shutil.which("recap", path=str(sys.prefix) + ("/Scripts" if sys.platform == "win32" else "/bin"))) else [sys.executable, "-m", "recap"]


@routes.delete("/connexions/{id_}", status_code=204, dependencies=[ICI])
def couper(id_: int, c: Base):
    connexions.couper(c, id_)


class Adresse(BaseModel):
    adresse: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None


@routes.put("/exterieur/adresse", status_code=204, dependencies=[ICI])
def choisir_adresse(a: Adresse, requete: Request, donnees: Donnees):
    requete.app.state.exterieur.fermer()
    exterieur.garder_adresse(donnees, a.adresse or None)


@routes.post("/exterieur", dependencies=[ICI])
def ouvrir(requete: Request):
    return requete.app.state.exterieur.ouvrir()


@routes.delete("/exterieur", status_code=204, dependencies=[ICI])
def fermer(requete: Request):
    requete.app.state.exterieur.fermer()


class Partage(BaseModel):
    jours: Literal[1, 7, 30] = 7


@routes.get("/visuels/{id_}/partages")
def lister_partages(id_: int, requete: Request, c: Base):
    creations.lire(c, id_, creations.VISUEL)
    return {"partages": connexions.partages(c, id_), "exterieur": requete.app.state.exterieur.etat()}


@routes.post("/visuels/{id_}/partages", status_code=201)
def partager(id_: int, p: Partage, requete: Request, c: Base):
    dehors = requete.app.state.exterieur.etat()
    if not dehors["ouverte"]:
        raise OuvertureImpossible("Ouvre d'abord l'adresse en ligne.")
    return {"adresse": f"{dehors['adresse']}/r/{connexions.partager(c, id_, p.jours)}"}


@routes.delete("/partages/{id_}", status_code=204)
def couper_partage(id_: int, c: Base):
    connexions.couper_partage(c, id_)
