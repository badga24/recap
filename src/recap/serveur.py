"""Le serveur local : l'API et l'interface."""
import errno
from collections.abc import Callable, Iterator
from datetime import date
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, StringConstraints, model_validator

from recap import __version__, base, groupe, liens, matiere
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
    donnees = chemin_base.parent
    matiere.vider_attente(donnees)
    app = FastAPI(title="Recap", version=__version__, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def seulement_cette_app(requete: Request, suite):
        """Empêche un site ouvert dans le même navigateur de parler à l'app."""
        origine = requete.headers.get("origin")
        if requete.url.hostname not in HOTES or (
            origine and urlsplit(origine).netloc != requete.headers.get("host")
        ):
            return JSONResponse({"detail": "Accès refusé."}, status_code=403)
        reponse = await suite(requete)
        reponse.headers["Cross-Origin-Resource-Policy"] = "same-origin"  # ni afficher ses photos
        reponse.headers["X-Content-Type-Options"] = "nosniff"
        return reponse

    @app.exception_handler(groupe.Introuvable)
    async def introuvable(_: Request, e: groupe.Introuvable):
        return JSONResponse({"detail": str(e)}, status_code=404)

    @app.exception_handler(liens.LienRefuse)
    async def lien_refuse(_: Request, e: liens.LienRefuse):
        return JSONResponse({"detail": str(e)}, status_code=422)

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
                "donnees": str(donnees)}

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

    def evenement_ou_404(c, id_: int):
        e = c.execute("SELECT id, nom, debut, fin FROM evenement WHERE id = ?", (id_,)).fetchone()
        if not e:
            raise HTTPException(404, "Cet événement n'existe pas.")
        return e

    def fichier_ou_404(c, id_: int):
        f = c.execute("SELECT chemin, mime_type FROM fichier WHERE id = ?", (id_,)).fetchone()
        if not f or not (donnees / f["chemin"]).is_file():
            raise HTTPException(404, "Ce fichier n'existe pas.")
        return f

    @app.get("/api/evenements/{id_}")
    def evenement(id_: int, c: Base):
        fichiers = c.execute(
            """SELECT id, nom_origine AS nom, mime_type, taille, pris_le, duree_ms, substr(empreinte, 1, 12) AS marque,
                      (SELECT e.id FROM extrait e WHERE e.fichier_id = fichier.id AND mime_type LIKE 'image/%') AS extrait_id
               FROM fichier WHERE evenement_id = ? ORDER BY pris_le IS NULL, pris_le, id""", (id_,))
        nb = liens.compter(c, id_)
        return {**evenement_ou_404(c, id_),
                "fichiers": [{**dict(f), "nb_liens": nb.get(f["extrait_id"], 0)} for f in fichiers],
                "participants": groupe.personnes(c, id_),
                "anecdotes": [{**a, "nb_liens": nb.get(a["extrait_id"], 0)} for a in groupe.anecdotes(c, id_)]}

    @app.get("/api/personnes")
    def personnes(c: Base):
        return groupe.personnes(c)

    @app.post("/api/evenements/{id_}/participants", status_code=201)
    def creer_participant(id_: int, p: groupe.FichePersonne, c: Base):
        evenement_ou_404(c, id_)
        return {"id": groupe.creer_participant(c, id_, p)}

    @app.put("/api/evenements/{id_}/participants/{personne_id}", status_code=204)
    def inscrire(id_: int, personne_id: int, c: Base):
        evenement_ou_404(c, id_)
        groupe.inscrire(c, id_, personne_id)

    @app.delete("/api/evenements/{id_}/participants/{personne_id}", status_code=204)
    def desinscrire(id_: int, personne_id: int, c: Base):
        groupe.desinscrire(c, id_, personne_id)

    @app.put("/api/personnes/{id_}", status_code=204)
    def modifier_personne(id_: int, p: groupe.FichePersonne, c: Base):
        groupe.modifier_personne(c, id_, p)

    @app.delete("/api/personnes/{id_}", status_code=204)
    def supprimer_personne(id_: int, c: Base):
        groupe.supprimer_personne(c, id_)

    @app.post("/api/evenements/{id_}/anecdotes", status_code=201)
    def creer_anecdote(id_: int, a: groupe.FicheAnecdote, c: Base):
        evenement_ou_404(c, id_)
        return {"id": groupe.creer_anecdote(c, id_, a)}

    @app.put("/api/anecdotes/{id_}", status_code=204)
    def modifier_anecdote(id_: int, a: groupe.FicheAnecdote, c: Base):
        groupe.modifier_anecdote(c, id_, a)

    @app.delete("/api/anecdotes/{id_}", status_code=204)
    def supprimer_anecdote(id_: int, c: Base):
        groupe.supprimer_anecdote(c, id_)

    @app.get("/api/familles")
    def familles(c: Base):
        return liens.catalogue(c)

    @app.get("/api/extraits/{id_}")
    def extrait(id_: int, c: Base):
        return liens.ouvrir(c, id_)

    @app.put("/api/extraits/{id_}/personnes/{personne_id}", status_code=204)
    def placer(id_: int, personne_id: int, c: Base):
        liens.placer(c, id_, personne_id)

    @app.delete("/api/extraits/{id_}/personnes/{personne_id}", status_code=204)
    def enlever(id_: int, personne_id: int, c: Base):
        liens.enlever(c, id_, personne_id)

    @app.post("/api/extraits/{id_}/liens", status_code=201)
    def creer_lien(id_: int, f: liens.FicheLien, c: Base):
        return {"id": liens.creer(c, id_, f)}

    @app.delete("/api/liens/{id_}", status_code=204)
    def retirer_lien(id_: int, c: Base):
        liens.retirer(c, id_)

    @app.post("/api/evenements/{id_}/fichiers", status_code=201)
    async def deposer(id_: int, nom: Annotated[str, Query(min_length=1, max_length=255)],
                      requete: Request, reponse: Response, c: Base):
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

    @app.get("/api/fichiers/{id_}")
    def original(id_: int, c: Base):
        f = fichier_ou_404(c, id_)
        return FileResponse(donnees / f["chemin"], media_type=f["mime_type"])

    @app.get("/api/fichiers/{id_}/vignette")
    def vignette(id_: int, c: Base):
        f = fichier_ou_404(c, id_)
        if not f["mime_type"].startswith("image/"):
            raise HTTPException(404, "Pas de vignette pour ce fichier.")
        # Un numéro peut resservir après une suppression : l'interface ajoute l'empreinte à l'adresse.
        return Response(matiere.vignette(donnees / f["chemin"]), media_type="image/jpeg",
                        headers={"Cache-Control": "private, max-age=31536000, immutable"})

    @app.delete("/api/fichiers/{id_}", status_code=204)
    def supprimer_fichier(id_: int, c: Base):
        if not matiere.supprimer(c, donnees, id_):
            raise HTTPException(404, "Ce fichier n'existe pas.")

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
