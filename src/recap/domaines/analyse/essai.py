"""Tester des liens du créateur sur une photo ou un texte à part : ce qu'un modèle y trouverait, sans rien ranger dans la base."""
import base64
import sqlite3
from pathlib import Path

from recap import moteurs
from recap.communs import masque, sessions
from recap.communs.contrat import ReponseRefusee, insister
from recap.communs.sessions import SessionRefusee
from recap.domaines.analyse import lier, visages
from recap.moteurs import Appel
from recap.socle import images, langues


def sur_photo(c: sqlite3.Connection, donnees: Path, liens: list[str], photo: Path, moteur_id: int, modele: str | None) -> dict:
    """Comme une analyse : les visages d'abord, si un lien en a besoin. « visages » : combien, ou rien s'ils n'ont pas été cherchés."""
    m, types = _verifier(c, donnees, liens, "image", moteur_id, modele)
    cadres = _visages(c, donnees, photo) if any(t["concerne"] == "personne" for t in types) else None
    demande = lier.composer(c, types, 1, dict.fromkeys(cadres or {}, 0), cadres=cadres, lire=lambda: images.lire(photo, lier.COTE_IMAGE))
    trouves = _demander(c, donnees, m, modele, demande)
    vue = demande.image_annotee() or images.en_jpeg(images.lire(photo, lier.COTE_IMAGE))
    sessions.noter(c, "essayer_photos", moteur_id, modele)
    return {"image": "data:image/jpeg;base64," + base64.b64encode(vue).decode(), "visages": None if cadres is None else len(cadres), "trouves": trouves}


def sur_texte(c: sqlite3.Connection, donnees: Path, liens: list[str], texte: str, moteur_id: int, modele: str | None) -> dict:
    """Les personnes sont celles que l'app connaît, tous événements confondus."""
    m, types = _verifier(c, donnees, liens, "texte", moteur_id, modele)
    cache = masque.Masque(c).cacher(texte)
    trouves = _demander(c, donnees, m, modele, lier.composer(c, types, 1, {f"p{p}": 0 for p in masque.variables(cache)}, texte=cache))
    sessions.noter(c, "essayer_textes", moteur_id, modele)
    return {"personnes": len(masque.variables(cache)), "trouves": trouves}


def _verifier(c: sqlite3.Connection, donnees: Path, liens: list[str], source: str, moteur_id: int, modele: str | None) -> tuple[sqlite3.Row, list[sqlite3.Row]]:
    siens = {f["id"] for f in c.execute("SELECT id FROM famille WHERE perso = 1 AND actif = 1 AND type_extrait = ?", (source,))}
    if not liens or not set(liens) <= siens:
        raise SessionRefusee("Une de ces demandes n'existe plus. Recharge la page.")
    m = sessions.moteur_ou_erreur(c, donnees, moteur_id, liens[0], modele)
    if m["genre"] == "mcp":
        raise SessionRefusee("Choisis un modèle que l'app peut appeler elle-même.")
    return m, lier.types_de(c, liens)


def _visages(c: sqlite3.Connection, donnees: Path, photo: Path) -> dict[str, tuple]:
    m = c.execute("SELECT id FROM moteur WHERE nom = 'Visages'").fetchone()
    try:
        moteur = moteurs.ouvrir(sessions.moteur_ou_erreur(c, donnees, m["id"], visages.FAMILLE), None, donnees)
    except SessionRefusee:
        raise SessionRefusee("Il faut d'abord trouver les visages. Installe le modèle « Visages » dans les réglages.") from None
    return {f"v{n}": cadre for n, (cadre, _) in enumerate(moteur.chercher(images.lire(photo, visages.COTE)), 1)}


def _demander(c: sqlite3.Connection, donnees: Path, m: sqlite3.Row, modele: str | None, demande: lier.Demande) -> list[dict]:
    if demande.vide:  # personne à regarder : rien ne part
        return []
    appel = Appel(lier.consignes(langues.lire(donnees)), demande.json, demande.schema, (demande.image_annotee(),) if demande.image else (), contexte=demande)
    try:
        acceptes, _ = insister(moteurs.ouvrir(m, modele, donnees), appel, lambda r: lier.verifier(demande, r)[0])
    except ReponseRefusee as e:
        raise SessionRefusee("Le modèle n'a pas respecté le format. Réessaie, ou choisis-en un autre.") from e
    noms = masque.prenoms(c)
    # Sur une photo, « qui » est le numéro dessiné sur le visage ; dans un texte, le prénom.
    dire = lambda repere: noms.get(int(repere[1:]), repere) if repere and repere.startswith("p") else repere
    return [{"lien": li["lien"], "personne": dire(li.get("personne")), "autre": dire(li.get("autre")),
             "texte": li.get("texte") and masque.montrer(li["texte"], noms)} for li in acceptes]
