"""Ce que toutes les routes partagent : la base et le dossier de données de l'app."""
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request

from recap.socle import base


def connexion(requete: Request) -> Iterator[sqlite3.Connection]:
    c = base.connecter(requete.app.state.base)
    try:
        yield c
    finally:
        c.close()


def dossier(requete: Request) -> Path:
    return requete.app.state.donnees


Base = Annotated[sqlite3.Connection, Depends(connexion)]
Donnees = Annotated[Path, Depends(dossier)]
