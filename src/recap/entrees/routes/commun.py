"""Ce que toutes les routes partagent : la base et le dossier de données de l'app."""
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from recap.socle import base, langues

A_DISTANCE = "recap.a_distance"  # posé par la porte du wifi (porte_wifi.py), jamais par la demande elle-même


def connexion(requete: Request) -> Iterator[sqlite3.Connection]:
    c = base.connecter(requete.app.state.base)
    try:
        yield c
    finally:
        c.close()


def dossier(requete: Request) -> Path:
    return requete.app.state.donnees


def langue_choisie(requete: Request) -> str:
    return langues.lire(requete.app.state.donnees)


def a_distance(requete: Request) -> bool:
    return requete.scope.get(A_DISTANCE, False)


def seulement_ici(requete: Request) -> None:
    if a_distance(requete):
        raise HTTPException(403, "Cela se fait sur l'ordinateur où Recap est installé.")


Base = Annotated[sqlite3.Connection, Depends(connexion)]
Donnees = Annotated[Path, Depends(dossier)]
Langue = Annotated[str, Depends(langue_choisie)]
ADistance = Annotated[bool, Depends(a_distance)]
ICI = Depends(seulement_ici)  # clés, accès donnés à d'autres, arrêt de l'app : refusé depuis un autre appareil
