"""Ouvrir l'app aux autres appareils du wifi. Tout se décide sur l'ordinateur : un appareil n'en invite pas un autre."""
from fastapi import APIRouter, Request

from recap.entrees.routes.commun import ICI, Langue
from recap.socle.langues import traduire

routes = APIRouter(prefix="/api/wifi", dependencies=[ICI])


def _rendre(etat: dict, langue: str) -> dict:
    return {**etat, "appareils": [{**a, "nom": traduire(a["nom"], langue)} for a in etat["appareils"]]}


@routes.get("")
def lire(requete: Request, langue: Langue):
    return _rendre(requete.app.state.wifi.etat(), langue)


@routes.post("")
def ouvrir(requete: Request, langue: Langue):
    return _rendre(requete.app.state.wifi.ouvrir(), langue)


@routes.delete("", status_code=204)
def fermer(requete: Request):
    requete.app.state.wifi.fermer()


@routes.delete("/appareils/{id_}", status_code=204)
def couper(id_: int, requete: Request):
    requete.app.state.wifi.couper(id_)
