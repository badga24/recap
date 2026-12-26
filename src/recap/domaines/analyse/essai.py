"""Essayer un lien avant de l'enregistrer : ce qu'un modèle trouverait sur quelques extraits, sans rien écrire."""
import random
import sqlite3
from collections.abc import Mapping
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from recap import moteurs
from recap.communs import masque, sessions
from recap.communs.contrat import ReponseRefusee, insister
from recap.communs.sessions import SessionRefusee
from recap.domaines.analyse import lier
from recap.moteurs import Appel
from recap.socle import langues

COMBIEN = 3


def essayer(c: sqlite3.Connection, donnees: Path, type_: Mapping, possibles: list[int], voulus: list[int], moteur_id: int, modele: str | None) -> list[dict]:
    """« voulus » : les extraits de l'essai d'avant, pour comparer. Sans eux, ils sont tirés au hasard."""
    m = sessions.moteur_ou_erreur(c, donnees, moteur_id, "activites" if type_["source"] == "image" else "textes")
    if m["genre"] == "mcp":
        raise SessionRefusee("Choisis un modèle que l'app peut appeler elle-même.")
    demandes = _choisir(c, donnees, type_, possibles, voulus)
    consignes = lier.consignes(langues.lire(donnees))

    def demander(d: lier.Demande) -> list[dict] | None:
        appel = Appel(consignes, d.json, d.schema, (d.image_annotee(),) if d.image else (), contexte=d)
        try:
            return insister(moteurs.ouvrir(m, modele, donnees), appel, lambda r: lier.verifier(d, r)[0])[0]
        except ReponseRefusee:
            return None  # les autres extraits disent quand même quelque chose

    with ThreadPoolExecutor(min(COMBIEN, moteurs.paralleles(m))) as fils:
        reponses = list(fils.map(demander, demandes.values()))
    if all(r is None for r in reponses):
        raise SessionRefusee("Le modèle n'a pas respecté le format. Réessaie, ou choisis-en un autre.")
    noms = masque.prenoms(c)
    return [{"extrait_id": x, "type": d.json["extrait"]["type"], "texte": masque.montrer(d.json["extrait"].get("texte", ""), noms),
             "trouves": None if r is None else [_en_clair(c, d, li, noms) for li in r]} for (x, d), r in zip(demandes.items(), reponses, strict=True)]


def _choisir(c: sqlite3.Connection, donnees: Path, type_: Mapping, possibles: list[int], voulus: list[int]) -> dict[int, lier.Demande]:
    if not possibles:
        raise SessionRefusee("Dépose d'abord quelques photos : l'essai se fait sur les tiennes." if type_["source"] == "image" else
                             "Ajoute d'abord une anecdote ou un document : l'essai se fait sur les tiens.")
    demandes: dict[int, lier.Demande] = {}
    for x in [v for v in voulus if v in possibles] or random.sample(possibles, len(possibles)):
        demande = lier.preparer(c, donnees, x, [], 1, None, type_)
        if not demande.vide:
            demandes[x] = demande
        if len(demandes) == COMBIEN:
            break
    if not demandes:
        raise SessionRefusee("Aucune photo de cet événement n'a assez de visages trouvés. Lance d'abord la recherche des visages." if type_["source"] == "image" else
                             "Aucun texte de cet événement ne parle d'assez de personnes que tu as ajoutées.")
    return demandes


def _en_clair(c: sqlite3.Connection, d: lier.Demande, li: dict, noms: dict[int, str]) -> dict:
    """« repere » : le numéro dessiné sur l'image, pour un visage qui n'a pas encore de nom."""
    return {"personne": _nommer(c, d, li.get("personne"), noms), "autre": _nommer(c, d, li.get("autre"), noms),
            "texte": li.get("texte") and masque.montrer(li["texte"], noms)}


def _nommer(c: sqlite3.Connection, d: lier.Demande, repere: str | None, noms: dict[int, str]) -> dict | None:
    if repere is None:
        return None
    if repere.startswith("p"):  # dans un texte, l'identifiant est celui de la personne
        return {"repere": None, "nom": noms.get(int(repere[1:]))}
    a = c.execute("""SELECT COALESCE(a.personne_id, g.personne_id) AS personne_id FROM apparition a
                     LEFT JOIN grappe g ON g.id = a.grappe_id WHERE a.id = ?""", (d.qui[repere],)).fetchone()
    return {"repere": repere, "nom": a and noms.get(a["personne_id"])}
