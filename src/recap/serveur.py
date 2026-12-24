"""Le serveur local : l'API et l'interface."""
from collections.abc import Callable, Iterator
from datetime import date
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, StringConstraints, model_validator

from recap import __version__, base
from recap.chemins import ressource

HOTES = {"127.0.0.1", "localhost"}


class NouvelEvenement(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    debut: date | None = None
    fin: date | None = None

    @model_validator(mode="after")
    def dates_dans_l_ordre(self):
        if self.debut and self.fin and self.fin < self.debut:
            raise ValueError("La fin est avant le début.")
        return self


def creer_app(chemin_base: Path, quitter: Callable[[], None] = lambda: None) -> FastAPI:
    base.preparer(chemin_base)
    app = FastAPI(title="Recap", version=__version__, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def seulement_cette_app(requete: Request, suite):
        """Empêche un site ouvert dans le même navigateur de parler à l'app."""
        origine = requete.headers.get("origin")
        if requete.url.hostname not in HOTES or (
            origine and urlsplit(origine).netloc != requete.headers.get("host")
        ):
            return JSONResponse({"detail": "Accès refusé."}, status_code=403)
        return await suite(requete)

    def connexion() -> Iterator:
        c = base.connecter(chemin_base)
        try:
            yield c
        finally:
            c.close()

    Base = Annotated[object, Depends(connexion)]

    @app.get("/api/etat")
    def etat(c: Base):
        types, guides = c.execute(
            "SELECT (SELECT COUNT(*) FROM type_lien WHERE actif = 1), (SELECT COUNT(*) FROM guide)").fetchone()
        return {"app": "recap", "version": __version__, "types_de_lien": types, "guides": guides,
                "donnees": str(chemin_base.parent)}

    @app.get("/api/evenements")
    def evenements(c: Base):
        return [dict(e) for e in c.execute(
            """SELECT e.id, e.nom, e.debut, e.fin,
                      (SELECT COUNT(*) FROM fichier f WHERE f.evenement_id = e.id) AS nb_fichiers
               FROM evenement e ORDER BY e.debut DESC, e.id DESC""")]

    @app.post("/api/evenements", status_code=201)
    def creer_evenement(e: NouvelEvenement, c: Base):
        curseur = c.execute("INSERT INTO evenement(nom, debut, fin) VALUES (?, ?, ?)",
                            (e.nom, e.debut and e.debut.isoformat(), e.fin and e.fin.isoformat()))
        return {"id": curseur.lastrowid}

    @app.post("/api/quitter", status_code=202)
    def arreter():
        quitter()
        return {"arret": True}

    interface = ressource("interface/dist")
    if interface.is_dir():
        app.mount("/", StaticFiles(directory=interface, html=True))
    else:
        @app.get("/")
        def interface_absente():
            return PlainTextResponse("Interface non construite : npm run build dans interface/", status_code=503)
    return app
