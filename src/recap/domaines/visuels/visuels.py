"""Les visuels d'un récap : une mise en scène, une marque et une musique. La page s'assemble à la demande."""
import json
import sqlite3
from pathlib import Path

from recap import moteurs
from recap.communs import creations, sessions
from recap.communs.contrat import ReponseRefusee, choix
from recap.communs.creations import HISTOIRE, VISUEL
from recap.communs.erreurs import Introuvable
from recap.communs.masque import Masque, montrer, prenoms
from recap.communs.sessions import SUITE, Contexte, SessionRefusee
from recap.domaines.visuels import contrat, marques, musiques, page, scenes
from recap.domaines.visuels.mise_en_scene import MODELES, mettre_en_scene, permises, repartir
from recap.moteurs import Appel
from recap.socle import langues
from recap.socle.base import en_une_fois


def _histoire(c: sqlite3.Connection, recap: int, personne: int | None) -> tuple[int, dict]:
    if not (h := creations.choisie(c, recap, HISTOIRE, personne)):
        raise SessionRefusee("Il faut d'abord écrire et choisir une histoire.")
    return h["id"], json.loads(h["contenu"])


def _images(c: sqlite3.Connection, donnees: Path, histoire: dict) -> dict[str, dict]:
    return page.infos(c, donnees, [int(i[1:]) for i in histoire["images_citees"]])


def creer(c: sqlite3.Connection, donnees: Path, recap: int, personne: int | None, marque: dict, musique: str | None,
          depuis: int | None = None) -> int:
    """Sans modèle : l'app met en scène elle-même. « depuis » garde une mise en scène, et change la marque ou la musique."""
    histoire_id, histoire = _histoire(c, recap, personne)
    if musique:
        musiques.chemin(donnees, musique)
    if depuis is not None:
        avant = creations.lire(c, depuis, VISUEL)
        contenu = {**json.loads(avant["contenu"]), "marque": marque, "musique": musique}
        histoire_id = contenu["histoire"]
    else:
        presentes = _images(c, donnees, histoire)
        contenu = {"histoire": histoire_id, "titre": histoire["titre"], "marque": marque, "musique": musique,
                   "scenes": mettre_en_scene(histoire["scenes"], presentes, marque["reglages"])}
    return _ajouter(c, recap, personne, contenu)


def _ajouter(c: sqlite3.Connection, recap: int, personne: int | None, contenu: dict) -> int:
    """Une version faite à la main ou par l'app : elle devient la version choisie."""
    with en_une_fois(c):
        id_ = creations.nouvelle(c, recap, VISUEL, personne)
        creations.terminer(c, id_, contenu, sources=[contenu["histoire"]])
    creations.garder(c, id_)
    return id_


def ouvrir(c: sqlite3.Connection, donnees: Path, id_: int) -> dict:
    """De quoi montrer et changer un visuel, prénoms remis."""
    v = creations.lire(c, id_, VISUEL)
    if not v["contenu"]:
        raise Introuvable("Ce visuel n'est pas encore prêt.")
    contenu, noms = json.loads(v["contenu"]), prenoms(c)
    histoire = json.loads(creations.lire(c, contenu["histoire"])["contenu"])
    textes = {s["id"]: s["texte"] for s in histoire["scenes"]}
    siennes = scenes.offertes(c, contenu.get("sur_mesure", {}))
    return {"id": id_, "recap_id": v["recap_id"], "personne_id": v["personne_id"], "version": v["version"], "choisie": bool(v["choisie"]),
            "titre": montrer(contenu["titre"], noms), "marque": contenu["marque"], "musique": contenu.get("musique"),
            "entrees": permises(contenu["marque"]["reglages"]["mouvement"]), "images": [int(i[1:]) for i in _images(c, donnees, histoire)],
            "scenes": [{"id": s["id"], "texte": montrer(textes[s["id"]], noms), "modele": s["modele"], "images": [int(i[1:]) for i in s["images"]],
                        "duree_ms": s["duree_ms"], "entree": s["entree"], "decor": s["decor"], "dessine": bool(s.get("dessin")),
                        "modeles": [*(m for m in MODELES if repartir(m, textes[s["id"]])), *siennes]} for s in contenu["scenes"]],
            "sur_mesure": {m: s["nom"] for m, s in siennes.items()},
            "bornes": {m: [mini, maxi] for m, (mini, maxi, _) in scenes.avec_celles_de_l_app(siennes).items()}}


def corriger(c: sqlite3.Connection, donnees: Path, id_: int, changements: list[dict]) -> int:
    """Une photo, un modèle de scène, une durée ou une entrée changés à la main."""
    v = creations.lire(c, id_, VISUEL)
    contenu = json.loads(v["contenu"])
    histoire = json.loads(creations.lire(c, contenu["histoire"])["contenu"])
    textes, voulus = {s["id"]: s["texte"] for s in histoire["scenes"]}, {x["id"]: x for x in changements}
    siennes = scenes.offertes(c, contenu.get("sur_mesure", {}))
    modeles = scenes.avec_celles_de_l_app(siennes)
    presentes, corrigees = set(_images(c, donnees, histoire)), []
    for s in contenu["scenes"]:
        if x := voulus.get(s["id"]):
            champs = s["champs"] if x["modele"] == s["modele"] else repartir(x["modele"], textes[s["id"]]) if x["modele"] in modeles else None
            if champs is None:
                raise SessionRefusee("Le texte de cette scène ne convient pas à ce modèle.")
            raisons, propre = contrat.verifier_scene(
                {**s, **{k: x[k] for k in ("modele", "duree_ms", "entree")}, "images": [f"e{i}" for i in x["images"]], "champs": champs,
                 "dessin": s.get("dessin") if x["dessin"] else None}, textes[s["id"]], presentes, contenu["marque"]["reglages"], modeles)
            if raisons:
                raise SessionRefusee("Cette scène ne va pas : " + raisons[0])
            s = propre
        corrigees.append(s)
    return _ajouter(c, v["recap_id"], v["personne_id"], {**contenu, **scenes.copier(siennes, corrigees)})


def en_page(c: sqlite3.Connection, donnees: Path, id_: int, export: bool = False) -> tuple[str, str]:
    """La page, et un nom de fichier."""
    v = creations.lire(c, id_, VISUEL)
    if not v["contenu"]:
        raise Introuvable("Ce visuel n'est pas encore prêt.")
    noms = prenoms(c)
    titre, pour, langue = _titre_destinataire_et_langue(c, v)
    return page.assembler(c, donnees, json.loads(v["contenu"]), noms, pour, titre, langue, export), f"{titre} - {pour}"


def _titre_destinataire_et_langue(c: sqlite3.Connection, v: sqlite3.Row) -> tuple[str, str, str]:
    """La page est dans la langue de son histoire, pas dans celle de l'app."""
    titre = c.execute("SELECT titre FROM recap WHERE id = ?", (v["recap_id"],)).fetchone()["titre"]
    histoire = json.loads(creations.lire(c, json.loads(v["contenu"])["histoire"])["contenu"])
    langue = histoire.get("langue", langues.FRANCAIS)
    return titre, langues.dire("Tout le groupe", langue) if v["personne_id"] is None else prenoms(c).get(v["personne_id"], ""), langue


def nom_de(c: sqlite3.Connection, id_: int) -> str:
    return " - ".join(_titre_destinataire_et_langue(c, creations.lire(c, id_, VISUEL))[:2])


def musique_de(c: sqlite3.Connection, id_: int) -> str | None:
    return json.loads(creations.lire(c, id_, VISUEL)["contenu"] or "{}").get("musique")


# ---- Avec un modèle ----

def _ouvrir_session(c: sqlite3.Connection, donnees: Path, type_: str, recap: int, personne: int | None, moteur: int, modele: str | None,
                    indications: str | None, reglages: dict) -> int:
    sessions.moteur_ou_erreur(c, donnees, moteur, type_, modele)
    with en_une_fois(c):
        if c.execute("""SELECT 1 FROM creation x JOIN session s ON s.id = x.session_id WHERE x.recap_id = ? AND x.type = ? AND x.personne_id IS ?
                        AND s.etat IN ('en_cours', 'pause') AND x.contenu IS NULL""", (recap, VISUEL, personne)).fetchone():
            raise SessionRefusee("Un visuel de cette histoire est déjà en cours.")
        c.execute("DELETE FROM creation WHERE recap_id = ? AND type = ? AND personne_id IS ? AND contenu IS NULL", (recap, VISUEL, personne))
        s = sessions.ouvrir(c, type_, moteur, modele, indications=indications, guide_texte=json.dumps(reglages.get("marque"), ensure_ascii=False),
                            reglages=creations.ouvrir_file({"recap": recap, **reglages}))
        creations.nouvelle(c, recap, VISUEL, personne, s)
    return s


def demander_mise_en_scene(c: sqlite3.Connection, donnees: Path, recap: int, personne: int | None, marque: dict, musique: str | None, moteur: int,
                           modele: str | None, indications: str | None, depuis: int | None = None, a_refaire: list[str] | None = None) -> int:
    _histoire(c, recap, personne)
    if musique:
        musiques.chemin(donnees, musique)
    return _ouvrir_session(c, donnees, "mettre_en_scene", recap, personne, moteur, modele, indications,
                           {"marque": marque, "musique": musique, "depuis": depuis, "a_refaire": a_refaire})


def demander_decors(c: sqlite3.Connection, donnees: Path, id_: int, moteur: int, modele: str | None) -> int:
    v = creations.lire(c, id_, VISUEL)
    contenu = json.loads(v["contenu"])
    if contenu["marque"]["reglages"]["decors"] != "dessins":
        raise SessionRefusee("Cette marque n'a pas de dessins. Choisis « dessins » dans ses réglages.")
    if not any(s.get("decor") for s in contenu["scenes"]):
        raise SessionRefusee("Aucune scène ne demande de dessin. Fais d'abord mettre en scène par un modèle.")
    return _ouvrir_session(c, donnees, "decorer", v["recap_id"], v["personne_id"], moteur, modele, None, {"depuis": id_})


def preparer(c: sqlite3.Connection, donnees: Path, session: sqlite3.Row, creation: sqlite3.Row) -> tuple[dict, dict]:
    """La demande à envoyer, et le contenu qu'elle complétera."""
    reglages = json.loads(session["reglages"])
    avant = json.loads(creations.lire(c, reglages["depuis"], VISUEL)["contenu"]) if reglages.get("depuis") else None
    if session["type"] == "decorer":
        return contrat.demande_decor(creation["id"], avant["scenes"], avant["marque"]), avant
    histoire_id, histoire = _histoire(c, creation["recap_id"], creation["personne_id"])
    formats = _images(c, donnees, histoire)
    images = [{"id": i, **f, "liens": histoire.get("descriptions", {}).get(i, [])} for i, f in formats.items()]
    marque = reglages["marque"]
    masque = Masque(c)
    # La version précédente ne sert que si elle raconte la même histoire.
    precedente = avant["scenes"] if avant and avant["histoire"] == histoire_id else None
    siennes = scenes.offertes(c, avant.get("sur_mesure", {}) if precedente else {})
    demande = contrat.demande(creation["id"], histoire["scenes"], images, {
        **marque, "univers": masque.cacher(marque["univers"]), "interdits": [masque.cacher(x) for x in marque["interdits"]]},
        session["indications"] and masque.cacher(session["indications"]), precedente and [{k: v for k, v in s.items() if k != "dessin"} for s in precedente],
        reglages.get("a_refaire") if precedente else None, scenes.en_modeles(siennes, masque))
    return demande, {"histoire": histoire_id, "titre": histoire["titre"], "marque": marque, "musique": reglages["musique"],
                     "scenes": precedente or [], "sur_mesure": siennes}


def completer(demande: dict, contenu: dict, reponse: object) -> dict:
    """Le contenu final, ou un refus avec ses raisons."""
    if demande["contrat"] == contrat.CONTRAT_DECOR:
        dessins = contrat.verifier_decor(demande, reponse)
        return {**contenu, "scenes": [{**s, "dessin": dessins.get(s["id"], s.get("dessin"))} for s in contenu["scenes"]]}
    rendues = contrat.verifier(demande, reponse, contenu["marque"]["reglages"])
    dessines = {s["id"]: s for s in contenu["scenes"] if s.get("dessin")}  # un dessin reste tant que sa description ne change pas
    return {**contenu, **scenes.copier(contenu["sur_mesure"], [
        {**s, "dessin": dessines[s["id"]]["dessin"]} if s["id"] in dessines and dessines[s["id"]]["decor"] == s["decor"] else s for s in rendues])}


def enregistrer(c: sqlite3.Connection, creation_id: int, contenu: dict) -> bool:
    with en_une_fois(c):
        if not creations.terminer(c, creation_id, contenu, sources=[contenu["histoire"]]):
            return False
    creations.garder(c, creation_id)  # l'aperçu montre toujours le dernier visuel ; les autres restent dans la liste
    return True


def _pas(x: Contexte) -> str:
    creation = creations.prendre(x.c, x.session["id"])
    if isinstance(creation, str):
        return creation
    try:
        demande, contenu = preparer(x.c, x.donnees, x.session, creation)
        consignes, schema = ((contrat.CONSIGNES_DECOR, contrat.SCHEMA_DECOR) if x.session["type"] == "decorer" else
                             (contrat.CONSIGNES, contrat.schema(choix(*(m["id"] for m in demande["modeles"])))))
        enregistrer(x.c, creation["id"], x.demander(Appel(consignes, demande, schema), lambda r: completer(demande, contenu, r)))
    except ReponseRefusee as e:
        creations.noter(x.c, creation, "echecs", "Le modèle n'a pas respecté le format : " + " ".join(e.raisons)[:500])
    except BaseException:
        creations.reposer(x.c, creation)
        raise
    return SUITE


sessions.PAS["mettre_en_scene"] = sessions.PAS["decorer"] = _pas


# ---- Marque ----

def deduire_marque(c: sqlite3.Connection, donnees: Path, texte: str, couleurs: list[str], verrouilles: dict, moteur_id: int, modele: str | None) -> dict:
    m = sessions.moteur_ou_erreur(c, donnees, moteur_id, "deduire_marque", modele)
    if m["genre"] == "mcp":
        raise SessionRefusee("Pour déduire une marque, choisis un modèle que l'app peut appeler elle-même.")
    demande = marques.demande(Masque(c).cacher(texte), couleurs, verrouilles)
    try:
        reponse, exact = moteurs.ouvrir(m, modele, donnees).repondre(Appel(marques.consignes(langues.lire(donnees)), demande, marques.SCHEMA))
        rendu = marques.verifier(demande, reponse)
    except ReponseRefusee as e:
        raise SessionRefusee("Le modèle n'a pas respecté le format. Réessaie, ou choisis-en un autre.") from e
    s = sessions.ouvrir(c, "deduire_marque", moteur_id, modele or exact, etat="terminee")
    c.execute("UPDATE session SET fin = CURRENT_TIMESTAMP WHERE id = ?", (s,))
    noms = prenoms(c)
    return {**rendu, "univers": montrer(rendu["univers"], noms), "consigne_decors": montrer(rendu["consigne_decors"], noms)}
