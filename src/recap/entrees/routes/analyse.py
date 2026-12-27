"""Moteurs, sessions, visages et relecture."""
import json
import logging
import sqlite3
import threading
import time
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, StringConstraints

from recap import moteurs
from recap.communs import modeles, sessions
from recap.communs.erreurs import Introuvable
from recap.communs.extraits import chemin_image
from recap.communs.sessions import SessionRefusee
from recap.domaines.analyse import detection, essai, lier, releve, visages
from recap.domaines.connexions import connexions
from recap.domaines.evenements import liens, matiere
from recap.entrees.routes.commun import ICI, Base, Donnees, Langue
from recap.entrees.routes.evenements import GARDER, evenement_ou_404
from recap.moteurs import Appel, ErreurMoteur, api, local
from recap.socle import images, systeme
from recap.socle.base import en_une_fois
from recap.socle.catalogue import VISION, modeles_livres
from recap.socle.langues import traduire

routes = APIRouter(prefix="/api")
Modele = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None


# ---- Analyse d'un événement ----

class Analyse(BaseModel):
    familles: Annotated[list[str], Field(min_length=1)]
    moteur_id: int
    modele: Modele = None


@routes.get("/evenements/{id_}/analyse")
def analyse(id_: int, c: Base, donnees: Donnees, langue: Langue):
    """Une ligne par famille : où on en est, et si la détection automatique a de quoi travailler."""
    evenement_ou_404(c, id_)
    lignes = c.execute(
        """SELECT fa.id, fa.nom, fa.type_extrait, fa.prerequis_id, fa.perso, COUNT(e.id) AS total,
                  SUM(EXISTS (SELECT 1 FROM tache t JOIN session s ON s.id = t.session_id
                              WHERE t.extrait_id = e.id AND t.famille_id = fa.id AND t.etat = 'terminee' AND s.ecartee = 0)) AS faits
           FROM famille fa LEFT JOIN (
             SELECT e.id, e.type FROM extrait e LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
             WHERE :e IN (f.evenement_id, a.evenement_id)) e ON e.type = fa.type_extrait
           WHERE fa.actif = 1 GROUP BY fa.id ORDER BY fa.rowid""", {"e": id_})
    return {"familles": [{**dict(f), "nom": f["nom"] if f["perso"] else traduire(f["nom"], langue), "perso": bool(f["perso"]), "faits": f["faits"] or 0} for f in lignes],
            "sessions": _sessions(c, langue, id_),
            "a_detecter": bool(detection.a_faire(c, donnees, id_))}


def _sessions(c: sqlite3.Connection, langue: str, evenement: int | None = None, actives: bool = False) -> list[dict]:
    return [{**s, "erreur": traduire(s["erreur"], langue), "moteur": traduire(s["moteur"], langue)}
            for s in sessions.resumer(c, evenement, actives)]


@routes.post("/evenements/{id_}/analyses", status_code=201)
def lancer(id_: int, a: Analyse, requete: Request, c: Base, donnees: Donnees):
    evenement_ou_404(c, id_)
    ouvertes = releve.lancer(c, donnees, id_, a.familles, a.moteur_id, a.modele)
    for s in ouvertes:
        requete.app.state.ouvriers.demarrer(s)
    return {"sessions": ouvertes}


@routes.post("/evenements/{id_}/detection", status_code=201)
def detecter(id_: int, requete: Request, c: Base, donnees: Donnees):
    """La détection automatique. L'écran la demande dès qu'il y a de quoi : la redemander ne fait rien."""
    evenement_ou_404(c, id_)
    ouvertes = detection.lancer(c, donnees, id_)
    for s in ouvertes:
        requete.app.state.ouvriers.demarrer(s)
    return {"sessions": ouvertes}


@routes.get("/evenements/{id_}/apercu")
def apercu(id_: int, c: Base, donnees: Donnees, langue: Langue, familles: Annotated[list[str], Query(min_length=1)]):
    """Exactement ce qui partirait pour un premier extrait, sans rien envoyer."""
    evenement_ou_404(c, id_)
    type_ = c.execute("SELECT type_extrait FROM famille WHERE id = ?", (familles[0],)).fetchone()
    extrait = next((e for e in liens.extraits(c, id_) if type_ and e["type"] == type_[0]), None)
    if not extrait:
        raise Introuvable("Il n'y a rien à envoyer pour cette famille.")
    demande = lier.preparer(c, donnees, extrait["id"], familles, 1, None)
    return {"extrait_id": extrait["id"], "demande": demande.json, "consignes": lier.consignes(langue)}


@routes.get("/extraits/{id_}/annotee")
def image_annotee(id_: int, c: Base, donnees: Donnees):
    demande = lier.preparer(c, donnees, id_, ["scene"], 1, None)
    if not (image := demande.image_annotee()):
        raise Introuvable("Cet extrait n'est pas une image.")
    return Response(image, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


# ---- Tester des liens du créateur, à part de tout événement ----

class EssaiTexte(BaseModel):
    liens: Annotated[list[str], Field(min_length=1)]
    texte: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
    moteur_id: int
    modele: Modele = None


@routes.post("/liens-sur-mesure/essai-photo")
async def essayer_photo(requete: Request, c: Base, donnees: Donnees, moteur_id: int, liens: Annotated[list[str], Query(min_length=1)], modele: Modele = None):
    """Une photo par requête : son contenu est le corps. Elle est effacée aussitôt."""
    recu, _ = await matiere.recevoir(requete.stream(), donnees)
    try:
        if not (await run_in_threadpool(matiere.reconnaitre, recu, "")).mime_type.startswith("image/"):
            raise matiere.FichierRefuse("Ce fichier n'est pas une photo.")
        return await run_in_threadpool(essai.sur_photo, c, donnees, liens, recu, moteur_id, modele)
    except matiere.FichierRefuse as e:
        raise HTTPException(415, str(e)) from e
    finally:
        recu.unlink(missing_ok=True)


@routes.post("/liens-sur-mesure/essai-texte")
def essayer_texte(e: EssaiTexte, c: Base, donnees: Donnees):
    return essai.sur_texte(c, donnees, e.liens, e.texte, e.moteur_id, e.modele)


# ---- Sessions ----

class Confier(BaseModel):
    moteur_id: int
    modele: Modele = None


@routes.get("/sessions")
def lister_sessions(c: Base, langue: Langue, actives: bool = False):
    return _sessions(c, langue, actives=actives)


@routes.post("/sessions/{id_}/{geste}", status_code=204)
def changer_session(id_: int, geste: Literal["pause", "reprendre", "arreter", "ecarter", "reintegrer"], requete: Request, c: Base):
    if geste in ("ecarter", "reintegrer"):
        return releve.ecarter(c, id_, geste == "ecarter")
    sessions.changer(c, id_, {"pause": "pause", "reprendre": "en_cours", "arreter": "arretee"}[geste])
    if geste == "reprendre":
        requete.app.state.ouvriers.demarrer(id_)


@routes.put("/sessions/{id_}/moteur", status_code=201)
def confier(id_: int, f: Confier, requete: Request, c: Base, donnees: Donnees):
    nouvelle = releve.confier(c, donnees, id_, f.moteur_id, f.modele)
    requete.app.state.ouvriers.demarrer(nouvelle)
    return {"id": nouvelle}


# ---- Visages ----

class Nom(BaseModel):
    personne_id: int | None


class Visages(BaseModel):
    apparitions: Annotated[list[int], Field(min_length=1, max_length=2000)]


@routes.get("/evenements/{id_}/visages")
def groupes_de_visages(id_: int, c: Base):
    evenement_ou_404(c, id_)
    return visages.grappes(c, id_)


@routes.get("/apparitions/{id_}/visage")
def portrait(id_: int, c: Base, donnees: Donnees):
    return Response(visages.portrait(c, donnees, id_), media_type="image/jpeg", headers=GARDER)


@routes.put("/visages/{id_}/nom", status_code=204)
def nommer(id_: int, n: Nom, c: Base):
    visages.nommer(c, id_, n.personne_id)


@routes.put("/visages/{id_}/ignore", status_code=204)
def ignorer(id_: int, c: Base):
    visages.ignorer(c, id_, True)


@routes.delete("/visages/{id_}/ignore", status_code=204)
def ne_plus_ignorer(id_: int, c: Base):
    visages.ignorer(c, id_, False)


@routes.put("/visages/{id_}/avec/{autre}", status_code=204)
def fusionner(id_: int, autre: int, c: Base):
    visages.fusionner(c, id_, autre)


@routes.post("/visages/separes", status_code=201)
def separer(v: Visages, c: Base):
    return {"id": visages.separer(c, v.apparitions)}


# ---- Relecture ----

@routes.get("/evenements/{id_}/relecture")
def a_relire(id_: int, c: Base, langue: Langue):
    evenement_ou_404(c, id_)
    return liens.a_relire(c, id_, langue)


@routes.put("/liens/{id_}/confirme", status_code=204)
def confirmer(id_: int, c: Base):
    liens.confirmer(c, id_)


# ---- Appareil et moteurs ----

class Service(BaseModel):
    """Un service en ligne, ou un modèle servi par Ollama ou LM Studio sur l'ordinateur."""
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    protocole: Literal["anthropic", "openai"]
    adresse: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None
    modele: Modele = None  # le premier de sa liste ; inutile pour un service dont l'app connaît les modèles
    images: bool = True
    cle: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None

    def reglages(self) -> dict:
        if self.protocole == "openai":
            adresse = urlsplit(self.adresse or "")
            # Sans chiffrement, la clé et la matière circuleraient en clair.
            if not adresse.hostname or not (adresse.scheme == "https" or (adresse.scheme == "http" and api.adresse_locale(self.adresse))):
                raise SessionRefusee("L'adresse doit commencer par https://, sauf pour un modèle sur cet ordinateur.")
        return {"protocole": self.protocole, **({"adresse": self.adresse} if self.protocole == "openai" else {})}


_installations: dict[str, float | str] = {}  # modèle -> part reçue, ou message d'erreur


@routes.get("/appareil")
def appareil(donnees: Donnees, langue: Langue):
    lu = systeme.appareil(donnees)
    return {**lu, "carte_graphique": traduire(lu["carte_graphique"], langue)}


@routes.get("/moteurs")
def lister_moteurs(c: Base, donnees: Donnees, langue: Langue):
    connexions.expirer(c)
    capacites: dict[int, dict] = {}
    for x in c.execute("SELECT moteur_id, travail, ms_par_unite FROM capacite ORDER BY rowid"):
        capacites.setdefault(x["moteur_id"], {})[x["travail"]] = x["ms_par_unite"]
    # Un lien du créateur va à tout modèle qui sait regarder, ou lire.
    siennes = [(f["id"], sessions.savoir_faire(f)) for f in c.execute("SELECT id, type_extrait, perso FROM famille WHERE perso = 1 AND actif = 1")]
    photos = {*VISION, "essayer_photos", *(f for f, besoin in siennes if besoin in VISION)}
    for travaux in capacites.values():
        travaux |= {f: travaux[besoin] for f, besoin in siennes if besoin in travaux}
        if "textes" in travaux:
            travaux |= {"decrire_lien": None, "essayer_textes": None}
        if "activites" in travaux:
            travaux["essayer_photos"] = None
    rendus = []
    for m in c.execute("SELECT * FROM moteur WHERE actif = 1 ORDER BY id"):
        reglages = json.loads(m["reglages"])
        pret, detail = moteurs.etat(m, donnees)
        modele = next(iter(reglages.get("modeles", [])), None)
        installation = _installations.get(modele)
        capacite = capacites.get(m["id"], {})
        siens = [{"nom": x.nom, "libelle": traduire(x.libelle, langue), "en_ligne": x.en_ligne, "ajoute": x.ajoute, "images": x.images,
                  "travaux": [t for t in capacite if x.images or t not in photos]} for x in modeles.lister(c, m)]
        rendus.append({
            "id": m["id"], "nom": traduire(m["nom"], langue), "genre": m["genre"], "pret": pret,
            "modeles": siens, "travaux": {t: ms for t, ms in capacite.items() if any(t in x["travaux"] for x in siens)},
            "detail": traduire(detail, langue),
            "en_ligne": any(x["en_ligne"] for x in siens), "adresse": reglages.get("adresse"),
            "installation": modele and {"modele": modele, "role": traduire(local.MODELES[modele][0], langue), "installe": pret,
                                        "taille": sum(p.taille for p in local.MODELES[modele][1]), "etat": traduire(installation, langue) if isinstance(installation, str) else installation}})
    choisis = sessions.par_defaut(c, rendus)
    pour = lambda m, *noms: sorted(t for t, (id_, nom) in choisis.items() if id_ == m["id"] and nom in noms)
    return [{**m, "defaut_pour": pour(m, *(x["nom"] for x in m["modeles"])),
             "modeles": [{**x, "defaut_pour": pour(m, x["nom"])} for x in m["modeles"]]} for m in rendus]


@routes.post("/modeles/{nom}", status_code=202)
def installer(nom: str, donnees: Donnees):
    if nom not in local.MODELES:
        raise Introuvable("Ce modèle n'existe pas.")
    if isinstance(_installations.get(nom), float):
        return  # déjà en route
    _installations[nom] = 0.0

    def telecharger() -> None:
        try:
            local.installer(donnees, nom, lambda part: _installations.__setitem__(nom, part))
            _installations.pop(nom, None)
        except ErreurMoteur as e:
            _installations[nom] = str(e)
        except Exception:
            logging.exception("Installation de %s", nom)
            _installations[nom] = "L'installation n'a pas abouti."
    threading.Thread(target=telecharger, daemon=True).start()


@routes.delete("/modeles/{nom}", status_code=204)
def retirer(nom: str, donnees: Donnees):
    if nom not in local.MODELES:
        raise Introuvable("Ce modèle n'existe pas.")
    local.retirer(donnees, nom)


@routes.post("/moteurs", status_code=201, dependencies=[ICI])
def ajouter_service(s: Service, c: Base):
    reglages = s.reglages()
    if not s.modele and not modeles_livres(reglages):
        raise SessionRefusee("Il faut choisir un modèle pour ce service.")
    if c.execute("SELECT 1 FROM moteur WHERE nom = ? AND version = '' AND actif = 1", (s.nom,)).fetchone():
        raise SessionRefusee("Une IA reliée porte déjà ce nom.")
    with en_une_fois(c):
        c.execute("UPDATE moteur SET version = 'retiré ' || id WHERE nom = ? AND actif = 0", (s.nom,))
        id_ = c.execute("INSERT INTO moteur(nom, genre, reglages) VALUES (?, 'api', ?)", (s.nom, json.dumps(reglages))).lastrowid
        c.executemany("INSERT INTO capacite(moteur_id, travail) VALUES (?, ?)", [(id_, t) for t in moteurs.travaux("api", reglages)])
        if s.modele:
            modeles.ajouter(c, id_, s.modele, s.images)
        if s.cle:
            api.garder_cle(id_, s.cle)
    return {"id": id_}


@routes.delete("/moteurs/{id_}", status_code=204, dependencies=[ICI])
def retirer_service(id_: int, c: Base):
    """Les sessions passées gardent son nom ; sa clé est effacée."""
    if not c.execute("UPDATE moteur SET actif = 0 WHERE id = ? AND genre = 'api'", (id_,)).rowcount:
        raise SessionRefusee("Cette IA est fournie avec l'app.")
    api.oublier_cle(id_)


class ModeleAjoute(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    images: bool = True


@routes.post("/moteurs/{id_}/modeles", status_code=201, dependencies=[ICI])
def ajouter_modele(id_: int, m: ModeleAjoute, c: Base):
    modeles.ajouter(c, id_, m.nom, m.images)


@routes.delete("/moteurs/{id_}/modeles", status_code=204, dependencies=[ICI])
def retirer_modele(id_: int, nom: str, c: Base):
    """Le nom n'est pas dans le chemin : il peut contenir une barre, comme « mistralai/pixtral »."""
    modeles.retirer(c, id_, nom)


@routes.get("/modeles-proposes", dependencies=[ICI])
def modeles_proposes(adresse: str):
    """Seulement pour un service de cet ordinateur : l'app n'appelle pas une adresse inconnue."""
    return api.modeles_proposes(adresse) if api.adresse_locale(adresse) else []


@routes.post("/moteurs/{id_}/essai")
def essayer(id_: int, famille: str, evenement: int, c: Base, donnees: Donnees, langue: Langue, modele: Modele = None):
    """Trois extraits, sans rien enregistrer : le temps réel sur cet appareil."""
    m = sessions.moteur_ou_erreur(c, donnees, id_, famille, modele)
    voulu = c.execute("SELECT type_extrait FROM famille WHERE id = ?", (famille,)).fetchone()
    extraits = [e["id"] for e in liens.extraits(c, evenement) if voulu and e["type"] == voulu[0]][:3]
    if not extraits:
        raise SessionRefusee("Dépose d'abord quelques photos : l'essai se fait sur les tiennes.")
    moteur, mesures, trouves = moteurs.ouvrir(m, modele, donnees), [], 0
    for x in extraits:
        debut = time.monotonic()
        if famille == visages.FAMILLE:
            trouves += len(moteur.chercher(images.lire(chemin_image(c, donnees, x), visages.COTE)))
        else:
            demande = lier.preparer(c, donnees, x, [famille], 1, None)
            if demande.vide:
                continue
            image = demande.image_annotee() if m["genre"] != "local" else None
            reponse, _ = moteur.repondre(Appel(lier.consignes(langue), demande.json, demande.schema, (image,) if image else (), contexte=demande))
            trouves += len(reponse.get("liens", []))
        mesures.append((time.monotonic() - debut) * 1000)
    if not mesures:
        raise SessionRefusee("Cherche d'abord les visages : cet essai en a besoin.")
    ms = sum(mesures) / len(mesures)
    c.execute("UPDATE capacite SET ms_par_unite = ?, mesure_le = CURRENT_TIMESTAMP WHERE moteur_id = ? AND travail = ?", (int(ms), id_, famille))
    return {"ms_par_unite": int(ms), "trouves": trouves, "essayes": len(mesures)}
