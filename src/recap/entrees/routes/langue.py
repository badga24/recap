"""La langue de l'app : interface, messages et nouvelles histoires."""
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from recap.entrees.routes.commun import Donnees, Langue
from recap.socle import langues

routes = APIRouter(prefix="/api")


class Choix(BaseModel):
    langue: Literal[tuple(langues.NOMS)]


@routes.get("/langue")
def lire(langue: Langue):
    return {"langue": langue}


@routes.put("/langue", status_code=204)
def changer(choix: Choix, donnees: Donnees):
    langues.garder(donnees, choix.langue)
