"""Marques, musiques, visuels et vidéos."""
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import APIRouter, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field, StringConstraints, field_validator

from recap.communs import creations, guides
from recap.communs.erreurs import Introuvable
from recap.domaines.visuels import ecriture, films, marques, motifs, musiques, page, scenes, visuels
from recap.entrees.routes.analyse import Modele
from recap.entrees.routes.commun import Base, Donnees, Langue
from recap.socle.langues import traduire

routes = APIRouter(prefix="/api")
Indications = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None
Roles = dict[str, str]


# ---- Marques ----

class Marque(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    texte: Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)] = ""
    couleurs: Annotated[list[str], Field(max_length=3)] = []
    roles_imposes: Roles = {}
    reglages: dict[str, str] = {}
    origines: dict[str, dict] = {}
    verrouilles: list[str] = []
    univers: str = ""
    consigne_decors: str = ""
    interdits: list[str] = []

    def en_reglages(self) -> dict:
        return marques.completer(self.model_dump(exclude={"nom", "texte"}))


class NouvelleMarque(Marque):
    motifs_de: int | None = None  # une copie garde les motifs de l'original


class Exemple(BaseModel):
    style: Literal[page.STYLES]
    lance: bool = False
    marque_id: int | None = None  # celle dont on montre les motifs
    reglages: dict[str, str]
    roles: Roles

    @field_validator("roles")
    @classmethod
    def _lisibles(cls, r: Roles) -> Roles:
        return marques.roles_lisibles(r)


class Motifs(BaseModel):
    voulus: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]
    moteur_id: int
    modele: Modele = None


class Deduire(BaseModel):
    texte: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=3000)]
    couleurs: Annotated[list[str], Field(max_length=3)] = []
    verrouilles: dict[str, str] = {}
    moteur_id: int
    modele: Modele = None


def _traduite(m: dict, langue: str) -> dict:
    """Une marque livrée avec l'app se montre dans la langue du créateur. Les siennes restent comme il les a écrites."""
    if not m["fourni"]:
        return m
    return {**m, **{n: traduire(m[n], langue) for n in ("nom", "texte", "univers", "consigne_decors")},
            "interdits": [traduire(x, langue) for x in m["interdits"]]}


@routes.get("/marques")
def lister_marques(c: Base, langue: Langue):
    return {"marques": [_traduite(marques.en_json(g), langue) for g in c.execute("SELECT * FROM guide WHERE type = 'marque' ORDER BY fourni DESC, id")],
            "signature": marques.signature(c), "possibles": marques.REGLAGES}


@routes.post("/marques", status_code=201)
def ajouter_marque(m: NouvelleMarque, c: Base):
    copies = {} if m.motifs_de is None else marques.motifs_de(c, m.motifs_de)
    return {"id": guides.ajouter(c, "marque", m.nom, m.texte, m.en_reglages() | copies)}


@routes.put("/marques/{id_}", status_code=204)
def modifier_marque(id_: int, m: Marque, c: Base):
    marques.modifier(c, id_, m.nom, m.texte, m.en_reglages())


@routes.put("/marques/{id_}/signature", status_code=204)
def signer(id_: int, c: Base):
    marques.signer(c, id_)


@routes.post("/marques/exemple")
def exemple(e: Exemple, c: Base, langue: Langue):
    marque = {"reglages": marques.completer({"reglages": e.reglages})["reglages"], "roles": e.roles,
              "motifs": [] if e.marque_id is None else marques.dessins(marques.lire(c, e.marque_id))}
    return HTMLResponse(page.exemple(marque, e.style, e.lance, langue))


@routes.post("/marques/{id_}/motifs", status_code=201)
def dessiner_motifs(id_: int, x: Motifs, requete: Request, c: Base, donnees: Donnees):
    s = motifs.demander(c, donnees, id_, x.voulus, x.moteur_id, x.modele)
    requete.app.state.ouvriers.demarrer(s)
    return {"session": s}


@routes.delete("/marques/{id_}/motifs", status_code=204)
def retirer_motifs(id_: int, c: Base):
    motifs.retirer(c, id_)


@routes.delete("/marques/{id_}/motifs/{motif}", status_code=204)
def retirer_motif(id_: int, motif: str, c: Base):
    motifs.retirer(c, id_, motif)


@routes.post("/marques/deduction")
def deduire(d: Deduire, c: Base, donnees: Donnees):
    propres = marques.completer({"couleurs": d.couleurs, "reglages": d.verrouilles})
    return visuels.deduire_marque(c, donnees, d.texte, propres["couleurs"], {n: propres["reglages"][n] for n in d.verrouilles if n in marques.REGLAGES},
                                  d.moteur_id, d.modele)


# ---- Musiques ----

@routes.get("/musiques")
def lister_musiques(donnees: Donnees, langue: Langue):
    return [{**m, "nom": traduire(m["nom"], langue)} if m["fournie"] else m for m in musiques.lister(donnees)]


@routes.get("/musiques/{id_}")
def ecouter(id_: str, donnees: Donnees):
    return FileResponse(musiques.chemin(donnees, id_), media_type="audio/mp4")


@routes.post("/musiques", status_code=201)
async def ajouter_musique(nom: str, requete: Request, donnees: Donnees):
    contenu = bytearray()
    async for morceau in requete.stream():
        contenu += morceau
        if len(contenu) > musiques.TAILLE_MAX:
            break
    return {"id": await run_in_threadpool(musiques.ajouter, donnees, nom, bytes(contenu))}


@routes.delete("/musiques/{id_}", status_code=204)
def retirer_musique(id_: str, donnees: Donnees):
    musiques.retirer(donnees, id_)


# ---- Scènes sur mesure ----

Demande = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]


class SceneVoulue(BaseModel):
    voulue: Demande
    moteur_id: int
    modele: Modele = None


class ApercuScene(BaseModel):
    reglages: dict[str, str]
    roles: Roles
    tirage: Annotated[int, Field(ge=0, le=10_000)] = 0
    lance: bool = False

    @field_validator("roles")
    @classmethod
    def _lisibles(cls, r: Roles) -> Roles:
        return marques.roles_lisibles(r)


@routes.get("/scenes")
def lister_scenes(c: Base):
    return scenes.lister(c)


@routes.post("/scenes", status_code=201)
def demander_scene(x: SceneVoulue, requete: Request, c: Base, donnees: Donnees):
    return _ecrire(x, requete, c, donnees)


@routes.post("/scenes/{id_}/retouches", status_code=201)
def retoucher_scene(id_: int, x: SceneVoulue, requete: Request, c: Base, donnees: Donnees):
    return _ecrire(x, requete, c, donnees, id_)


def _ecrire(x: SceneVoulue, requete: Request, c, donnees, depuis: int | None = None) -> dict:
    s = ecriture.demander(c, donnees, x.voulue, x.moteur_id, x.modele, depuis)
    requete.app.state.ouvriers.demarrer(s)
    return {"session": s}


@routes.post("/scenes/{id_}/apercu")
def apercu_scene(id_: int, x: ApercuScene, c: Base, donnees: Donnees, langue: Langue):
    marque = {"reglages": marques.completer({"reglages": x.reglages})["reglages"], "roles": x.roles}
    return HTMLResponse(ecriture.apercu(c, donnees, id_, marque, x.tirage, x.lance, langue), headers={"Cache-Control": "no-store"})


@routes.put("/scenes/{id_}/gardee", status_code=204)
def garder_scene(id_: int, c: Base):
    scenes.garder(c, id_)


@routes.delete("/scenes/{id_}", status_code=204)
def supprimer_scene(id_: int, c: Base):
    scenes.supprimer(c, id_)


# ---- Visuels ----

class Habillage(BaseModel):
    """La marque telle qu'elle est maintenant, avec la palette calculée par l'interface."""
    marque_id: int
    roles: Roles
    musique: str | None = None

    @field_validator("roles")
    @classmethod
    def _lisibles(cls, r: Roles) -> Roles:
        return marques.roles_lisibles(r)

    def copier(self, c) -> dict:
        m = marques.lire(c, self.marque_id)
        return {k: m[k] for k in ("id", "nom", "reglages", "univers", "consigne_decors", "interdits")} | {"roles": self.roles, "motifs": marques.dessins(m)}


class NouveauVisuel(Habillage):
    personne_id: int | None = None
    moteur_id: int | None = None  # vide = l'app met en scène elle-même
    modele: Modele = None
    indications: Indications = None
    depuis: int | None = None
    a_refaire: list[str] | None = None


class SceneCorrigee(BaseModel):
    id: str
    modele: str
    images: list[int]
    duree_ms: Annotated[int, Field(ge=1000, le=20_000)]
    entree: str
    dessin: bool = True


class AvecModele(BaseModel):
    moteur_id: int
    modele: Modele = None


@routes.post("/recaps/{id_}/visuels", status_code=201)
def creer_visuel(id_: int, v: NouveauVisuel, requete: Request, c: Base, donnees: Donnees):
    if not c.execute("SELECT 1 FROM recap WHERE id = ?", (id_,)).fetchone():
        raise Introuvable("Ce récap n'existe pas.")
    marque = v.copier(c)
    if v.moteur_id is None:
        return {"id": visuels.creer(c, donnees, id_, v.personne_id, marque, v.musique, v.depuis)}
    s = visuels.demander_mise_en_scene(c, donnees, id_, v.personne_id, marque, v.musique, v.moteur_id, v.modele, v.indications or None,
                                       v.depuis, v.a_refaire)
    requete.app.state.ouvriers.demarrer(s)
    return {"session": s}


@routes.get("/visuels/{id_}")
def ouvrir_visuel(id_: int, requete: Request, c: Base, donnees: Donnees, langue: Langue):
    return visuels.ouvrir(c, donnees, id_) | {"film": _film(requete, id_, langue)}


def _film(requete: Request, id_: int, langue: str) -> dict:
    etat = requete.app.state.films.etat(id_)
    return {**etat, "erreur": traduire(etat["erreur"], langue)}


@routes.post("/visuels/{id_}/corrections", status_code=201)
def corriger_visuel(id_: int, scenes: list[SceneCorrigee], c: Base, donnees: Donnees):
    return {"id": visuels.corriger(c, donnees, id_, [s.model_dump() for s in scenes])}


@routes.post("/visuels/{id_}/decors", status_code=201)
def decorer(id_: int, x: AvecModele, requete: Request, c: Base, donnees: Donnees):
    s = visuels.demander_decors(c, donnees, id_, x.moteur_id, x.modele)
    requete.app.state.ouvriers.demarrer(s)
    return {"session": s}


def _telechargement(nom: str) -> dict[str, str]:
    return {"Content-Disposition": f"attachment; filename*=UTF-8''{quote(nom)}"}


@routes.get("/visuels/{id_}/page")
def ouvrir_page(id_: int, c: Base, donnees: Donnees, telecharger: bool = False):
    html, nom = visuels.en_page(c, donnees, id_)
    return HTMLResponse(html, headers={"Cache-Control": "no-store"} | (_telechargement(f"{nom}.html") if telecharger else {}))


@routes.post("/visuels/{id_}/film", status_code=202)
def filmer(id_: int, requete: Request, c: Base, langue: Langue):
    creations.lire(c, id_, creations.VISUEL)
    if not films.navigateur():
        raise films.FilmImpossible("Il faut Chrome, Edge, Brave ou Chromium sur cet ordinateur pour faire la vidéo.")
    requete.app.state.films.demarrer(id_)
    return _film(requete, id_, langue)


@routes.delete("/visuels/{id_}/film", status_code=204)
def annuler_film(id_: int, requete: Request):
    requete.app.state.films.annuler(id_)


@routes.get("/visuels/{id_}/film")
def telecharger_film(id_: int, c: Base, donnees: Donnees):
    creations.lire(c, id_, creations.VISUEL)
    if not (p := films.chemin(donnees, id_)).is_file():
        raise Introuvable("Cette vidéo n'est pas encore faite.")
    return FileResponse(p, media_type="video/mp4", headers=_telechargement(f"{visuels.nom_de(c, id_)}.mp4"))
