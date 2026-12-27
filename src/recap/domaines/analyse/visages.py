"""Les visages : les trouver, regrouper ceux qui se ressemblent, et leur donner un nom."""
import sqlite3
from collections import defaultdict
from pathlib import Path

import numpy as np

from recap.communs.erreurs import Introuvable
from recap.communs.extraits import chemin_image, quitter_sans_image, verifier_personnes
from recap.socle import images
from recap.socle.base import en_une_fois

FAMILLE = "visages"
COTE = 1600
MEME_PERSONNE = 0.42  # ressemblance moyenne entre deux groupes ; plus haut, moins d'erreurs et plus de groupes
PEUT_ETRE = 0.28  # assez pour demander « Est-ce Karim ? »


def chercher(c: sqlite3.Connection, donnees: Path, moteur, session_id: int, tache_id: int, extrait_id: int) -> bool:
    try:
        image = images.lire(chemin_image(c, donnees, extrait_id), COTE)
    except (OSError, ValueError, SyntaxError) as e:  # une photo coupée en route : les autres continuent
        raise Introuvable("Cette photo n'a pas pu être lue.") from e
    trouves = moteur.chercher(image)
    with en_une_fois(c):
        if not c.execute("""UPDATE tache SET etat = 'terminee' WHERE id = ? AND etat = 'en_cours'
                            AND session_id IN (SELECT id FROM session WHERE etat IN ('en_cours', 'pause'))""", (tache_id,)).rowcount:
            return False
        c.executemany("INSERT INTO apparition(extrait_id, x, y, largeur, hauteur, vecteur, session_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                      [(extrait_id, *cadre, vecteur, session_id) for cadre, vecteur in trouves])
    return True


def regrouper(c: sqlite3.Connection) -> None:
    """Range les nouveaux visages. Deux groupes déjà formés ne fusionnent jamais seuls : c'est au créateur de le dire."""
    with en_une_fois(c):
        visages = c.execute("""SELECT id, extrait_id, grappe_id, vecteur FROM apparition
                               WHERE vecteur IS NOT NULL AND personne_id IS NULL ORDER BY grappe_id IS NULL, id""").fetchall()
        groupes: dict = defaultdict(list)
        for v in visages:
            groupes[v["grappe_id"] or f"nouveau-{v['id']}"].append(v)
        noms = list(groupes)
        if not any(isinstance(n, str) for n in noms):
            return
        for membres in _agglomerer(noms, groupes):
            ancien = next((n for n in membres if isinstance(n, int)), None)
            grappe = ancien or c.execute("INSERT INTO grappe DEFAULT VALUES").lastrowid
            c.executemany("UPDATE apparition SET grappe_id = ? WHERE id = ?",
                          [(grappe, v["id"]) for n in membres if isinstance(n, str) for v in groupes[n]])


def _agglomerer(noms: list, groupes: dict) -> list[list]:
    """Rapproche les deux groupes les plus ressemblants, encore et encore, tant qu'ils se ressemblent assez."""
    n = len(noms)
    sommes = np.stack([np.sum([np.frombuffer(v["vecteur"], np.float32) for v in groupes[g]], axis=0) for g in noms])
    tailles = np.array([len(groupes[g]) for g in noms], dtype=float)
    produits = sommes @ sommes.T
    interdit = np.eye(n, dtype=bool)
    extraits = [{v["extrait_id"] for v in groupes[g]} for g in noms]
    ou = defaultdict(list)
    for i, xs in enumerate(extraits):
        for x in xs:
            ou[x].append(i)
    for ensemble in ou.values():  # deux visages d'une même image sont deux personnes
        interdit[np.ix_(ensemble, ensemble)] = True
    anciens = [i for i, g in enumerate(noms) if isinstance(g, int)]
    interdit[np.ix_(anciens, anciens)] = True
    membres = {i: [g] for i, g in enumerate(noms)}
    ressemblance = np.where(interdit, -np.inf, produits / np.outer(tailles, tailles))
    while len(membres) > 1:
        i, j = divmod(int(np.argmax(ressemblance)), n)
        if ressemblance[i, j] < MEME_PERSONNE:
            break
        membres[i] += membres.pop(j)
        produits[i] += produits[j]
        produits[:, i] = produits[i]
        tailles[i] += tailles[j]
        interdit[i] |= interdit[j]
        interdit[:, i] = interdit[i]
        interdit[j] = interdit[:, j] = True
        ressemblance[i] = np.where(interdit[i], -np.inf, produits[i] / (tailles[i] * tailles))
        ressemblance[:, i] = ressemblance[i]
        ressemblance[j] = ressemblance[:, j] = -np.inf
    return list(membres.values())


def grappes(c: sqlite3.Connection, evenement_id: int) -> list[dict]:
    """Les groupes vus dans un événement, les plus présents d'abord, avec une supposition pour ceux sans nom."""
    lignes = c.execute(
        """SELECT a.id, a.grappe_id, a.extrait_id, a.personne_id AS corrige, a.vecteur, a.largeur * a.hauteur AS taille,
                  g.personne_id, g.ignoree, f.evenement_id, f.id AS fichier_id
           FROM apparition a JOIN grappe g ON g.id = a.grappe_id JOIN extrait e ON e.id = a.extrait_id
           JOIN fichier f ON f.id = e.fichier_id ORDER BY taille DESC, a.id""").fetchall()
    par_grappe: dict[int, list] = defaultdict(list)
    for ligne in lignes:
        if ligne["corrige"] is None:
            par_grappe[ligne["grappe_id"]].append(ligne)
    moyennes = {g: np.mean([np.frombuffer(v["vecteur"], np.float32) for v in vs if v["vecteur"]] or [np.zeros(128)], axis=0)
                for g, vs in par_grappe.items()}
    rendus = []
    for g, tous in par_grappe.items():
        ici = [v for v in tous if v["evenement_id"] == evenement_id]
        if ici:
            nom, ignoree = tous[0]["personne_id"], bool(tous[0]["ignoree"])
            rendus.append({
                "id": g, "personne_id": nom, "ignoree": ignoree, "nb_fichiers": len({v["fichier_id"] for v in ici}),
                "visages": [{"id": v["id"], "extrait_id": v["extrait_id"]} for v in ici],
                "supposition": None if nom or ignoree else _supposer(g, tous, par_grappe, moyennes)})
    return sorted(rendus, key=lambda r: (r["ignoree"], r["personne_id"] is not None, -r["nb_fichiers"], r["id"]))


def _supposer(g: int, tous: list, par_grappe: dict, moyennes: dict) -> int | None:
    ici = {v["extrait_id"] for v in tous}
    candidats = [(float(moyennes[g] @ moyennes[h]), vs[0]["personne_id"]) for h, vs in par_grappe.items()
                 if vs[0]["personne_id"] and not ici & {v["extrait_id"] for v in vs}]
    meilleur = max(candidats, default=(0.0, None))
    return meilleur[1] if meilleur[0] >= PEUT_ETRE else None


def _grappe(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    if not (g := c.execute("SELECT * FROM grappe WHERE id = ?", (id_,)).fetchone()):
        raise Introuvable("Ce groupe de visages n'existe plus. Recharge la page.")
    return g


def _evenements(c: sqlite3.Connection, grappe_id: int) -> set[int]:
    return {e["evenement_id"] for e in c.execute(
        """SELECT DISTINCT f.evenement_id FROM apparition a JOIN extrait e ON e.id = a.extrait_id
           JOIN fichier f ON f.id = e.fichier_id WHERE a.grappe_id = ?""", (grappe_id,))}


def nommer(c: sqlite3.Connection, id_: int, personne_id: int | None) -> None:
    """Nommer un groupe nomme tous ses visages, et inscrit la personne aux événements où on la voit. Celle d'avant quitte ceux où on ne la voit plus."""
    with en_une_fois(c):
        avant = _grappe(c, id_)["personne_id"]
        verifier_personnes(c, set() if personne_id is None else {personne_id})
        c.execute("UPDATE grappe SET personne_id = ?, ignoree = 0 WHERE id = ?", (personne_id, id_))
        if personne_id is not None:
            c.execute("""INSERT OR IGNORE INTO participation(evenement_id, personne_id)
                         SELECT DISTINCT f.evenement_id, ? FROM apparition a JOIN extrait e ON e.id = a.extrait_id
                         JOIN fichier f ON f.id = e.fichier_id WHERE a.grappe_id = ? AND a.personne_id IS NULL""", (personne_id, id_))
        if avant not in (None, personne_id):
            quitter_sans_image(c, avant, _evenements(c, id_))


def ignorer(c: sqlite3.Connection, id_: int, ignoree: bool) -> None:
    """Un passant : ni compté, ni montré aux modèles."""
    with en_une_fois(c):
        avant = _grappe(c, id_)["personne_id"]
        c.execute("UPDATE grappe SET ignoree = ?, personne_id = CASE WHEN ? THEN NULL ELSE personne_id END WHERE id = ?",
                  (ignoree, ignoree, id_))
        if ignoree and avant is not None:
            quitter_sans_image(c, avant, _evenements(c, id_))


def fusionner(c: sqlite3.Connection, garde: int, absorbe: int) -> None:
    with en_une_fois(c):
        a, b = _grappe(c, garde), _grappe(c, absorbe)
        if garde == absorbe:
            return
        c.execute("UPDATE apparition SET grappe_id = ? WHERE grappe_id = ?", (garde, absorbe))
        c.execute("UPDATE grappe SET personne_id = ? WHERE id = ?", (a["personne_id"] or b["personne_id"], garde))
        c.execute("DELETE FROM grappe WHERE id = ?", (absorbe,))


def separer(c: sqlite3.Connection, apparitions: list[int]) -> int:
    """Ces visages étaient à quelqu'un d'autre : ils forment un nouveau groupe, sans nom."""
    with en_une_fois(c):
        nouvelle = c.execute("INSERT INTO grappe DEFAULT VALUES").lastrowid
        marques = ",".join("?" * len(apparitions))
        avant = {g["personne_id"] for g in c.execute(
            f"SELECT g.personne_id FROM grappe g JOIN apparition a ON a.grappe_id = g.id WHERE a.id IN ({marques}) AND g.personne_id IS NOT NULL", apparitions)}
        if c.execute(f"UPDATE apparition SET grappe_id = ? WHERE id IN ({marques}) AND vecteur IS NOT NULL",
                     (nouvelle, *apparitions)).rowcount != len(set(apparitions)):
            raise Introuvable("Un de ces visages n'existe plus. Recharge la page.")
        c.execute("DELETE FROM grappe WHERE id NOT IN (SELECT grappe_id FROM apparition WHERE grappe_id IS NOT NULL)")
        for personne in avant:
            quitter_sans_image(c, personne, _evenements(c, nouvelle))
    return nouvelle


def portrait(c: sqlite3.Connection, donnees: Path, apparition_id: int) -> bytes:
    a = c.execute("SELECT extrait_id, x, y, largeur, hauteur FROM apparition WHERE id = ? AND x IS NOT NULL", (apparition_id,)).fetchone()
    if not a:
        raise Introuvable("Ce visage n'existe plus.")
    im = images.lire(chemin_image(c, donnees, a["extrait_id"]), COTE)
    cx, cy = (a["x"] + a["largeur"] / 2) * im.width, (a["y"] + a["hauteur"] / 2) * im.height
    cote = 0.8 * max(a["largeur"] * im.width, a["hauteur"] * im.height)
    im = im.crop((max(0, int(cx - cote)), max(0, int(cy - cote)), min(im.width, int(cx + cote)), min(im.height, int(cy + cote))))
    im.thumbnail((200, 200))
    return images.en_jpeg(im)
