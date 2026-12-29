"""Le serveur local : l'API et l'interface."""
from collections.abc import Callable
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from recap import __version__, moteurs
from recap.communs import erreurs, guides, sessions
from recap.domaines.evenements import liens, matiere
from recap.domaines.visuels import films, musiques
from recap.entrees import exterieur, wifi
from recap.entrees.routes import analyse, connexions, evenements, langue, recaps, visuels
from recap.entrees.routes import wifi as routes_wifi
from recap.entrees.routes.commun import A_DISTANCE, ICI, ADistance, Base, Donnees
from recap.socle import base, langues
from recap.socle.chemins import ressource

HOTES = {"127.0.0.1", "localhost"}
_STATUTS = {erreurs.Introuvable: 404, liens.LienRefuse: 422, sessions.SessionRefusee: 409,
            moteurs.ErreurMoteur: 502, guides.GuideRefuse: 409,
            musiques.MusiqueRefusee: 422, films.FilmImpossible: 409,
            exterieur.OuvertureImpossible: 409, wifi.WifiImpossible: 409}  # leur message est montré au créateur, dans sa langue


def creer_app(chemin_base: Path, quitter: Callable[[], None] = lambda: None, port: int = 8756) -> FastAPI:
    base.preparer(chemin_base)
    donnees = chemin_base.parent
    matiere.vider_attente(donnees)
    ouvriers, cineaste = sessions.Ouvriers(chemin_base, donnees), films.Films(chemin_base, donnees)
    dehors = exterieur.Exterieur(chemin_base, donnees)

    @asynccontextmanager
    async def vie(_: FastAPI):
        yield
        await run_in_threadpool(app.state.wifi.fermer)
        await run_in_threadpool(dehors.fermer)
        await run_in_threadpool(cineaste.fermer)
        await run_in_threadpool(ouvriers.fermer)

    app = FastAPI(title="Recap", version=__version__, docs_url=None, redoc_url=None, openapi_url=None, lifespan=vie)
    app.state.base, app.state.donnees, app.state.ouvriers = chemin_base, donnees, ouvriers
    app.state.films, app.state.port = cineaste, port
    app.state.exterieur, app.state.wifi = dehors, wifi.Wifi(app, donnees)

    def refuser(message: str, statut: int) -> JSONResponse:
        return JSONResponse({"detail": langues.traduire(message, langues.lire(donnees))}, status_code=statut)

    @app.middleware("http")
    async def seulement_cette_app(requete: Request, suite):
        """Empêche un site ouvert dans le même navigateur de parler à l'app."""
        origine = requete.headers.get("origin")
        # Depuis le wifi, la porte a déjà vérifié l'adresse demandée.
        if (not requete.scope.get(A_DISTANCE) and requete.url.hostname not in HOTES) or (
            origine and urlsplit(origine).netloc != requete.headers.get("host")
        ):
            return refuser("Accès refusé.", 403)
        reponse = await suite(requete)
        reponse.headers["Cross-Origin-Resource-Policy"] = "same-origin"  # ni afficher ses photos
        reponse.headers["X-Content-Type-Options"] = "nosniff"
        return reponse

    for erreur, statut in _STATUTS.items():
        app.add_exception_handler(erreur, lambda _, e, statut=statut: refuser(str(e), statut))
    app.add_exception_handler(HTTPException, lambda _, e: refuser(e.detail, e.status_code))

    app.include_router(connexions.routes_mcp(en_ligne=False))

    @app.get("/api/etat")
    def etat(c: Base, donnees: Donnees, a_distance: ADistance):
        types, guides = c.execute(
            "SELECT (SELECT COUNT(*) FROM type_lien WHERE actif = 1), (SELECT COUNT(*) FROM guide)").fetchone()
        return {"app": "recap", "version": __version__, "types_de_lien": types, "guides": guides,
                "donnees": str(donnees), "a_distance": a_distance}

    for domaine in (evenements, analyse, recaps, visuels, connexions, langue, routes_wifi):
        app.include_router(domaine.routes)

    @app.post("/api/quitter", status_code=202, dependencies=[ICI])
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
