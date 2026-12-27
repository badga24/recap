"""Les scènes du créateur : écrites par une IA (ecriture.py), rangées ici, version par version. Celle qu'il garde peut servir dans ses récaps."""
import hashlib
import json
import sqlite3

from recap.communs.erreurs import Introuvable
from recap.communs.masque import Masque
from recap.domaines.visuels.mise_en_scene import MODELES, Modeles
from recap.socle.base import en_une_fois


def lire(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    if not (s := c.execute("SELECT *, IFNULL(famille_id, id) AS famille FROM scene WHERE id = ?", (id_,)).fetchone()):
        raise Introuvable("Cette scène n'existe plus.")
    return s


def lister(c: sqlite3.Connection) -> list[dict]:
    """Chaque scène avec ses versions, de la plus ancienne à la plus récente. La dernière demandée d'abord."""
    familles: dict[int, list[dict]] = {}
    for s in c.execute("SELECT *, IFNULL(famille_id, id) AS famille FROM scene ORDER BY id"):
        familles.setdefault(s["famille"], []).append({
            **{n: s[n] for n in ("id", "nom", "phrase", "voulue", "cree_le")}, "photos": [s["photos_min"], s["photos_max"]],
            "gardee": bool(s["gardee"]), "doute": s["remarques"] != "[]"})
    return [{"id": f, "versions": v} for f, v in sorted(familles.items(), key=lambda x: -x[1][-1]["id"])]


def ajouter(c: sqlite3.Connection, famille: int | None, fiche: dict, voulue: str, remarques: list[str]) -> int:
    return c.execute("INSERT INTO scene(famille_id, nom, phrase, photos_min, photos_max, code, voulue, remarques) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                     (famille, fiche["nom"], fiche["phrase"], *fiche["photos"], fiche["code"], voulue, json.dumps(remarques, ensure_ascii=False))).lastrowid


def garder(c: sqlite3.Connection, id_: int) -> None:
    """Une seule version d'une scène sert aux récaps. Les autres restent, pour y revenir."""
    with en_une_fois(c):
        c.execute("UPDATE scene SET gardee = id = :i WHERE IFNULL(famille_id, id) = :f", {"i": id_, "f": lire(c, id_)["famille"]})


def supprimer(c: sqlite3.Connection, id_: int) -> None:
    """Toutes ses versions. Les récaps qui la montrent ont leur copie."""
    c.execute("DELETE FROM scene WHERE id = ?", (lire(c, id_)["famille"],))


# ---- Dans un visuel ----

def offertes(c: sqlite3.Connection, copiees: dict[str, dict]) -> dict[str, dict]:
    """Ce qu'un visuel peut montrer : les scènes gardées, et celles dont il a déjà la copie.
    Leur nom vient de leur code : la même scène a toujours le même, et une copie ne peut pas être prise pour une autre."""
    gardees = c.execute("SELECT * FROM scene WHERE gardee = 1 ORDER BY id").fetchall()
    return {**copiees, **{"scene-" + hashlib.sha256(s["code"].encode()).hexdigest()[:12]: {
        "nom": s["nom"], "phrase": s["phrase"], "photos": [s["photos_min"], s["photos_max"]], "code": s["code"]} for s in gardees}}


def avec_celles_de_l_app(siennes: dict[str, dict]) -> Modeles:
    return MODELES | {id_: (*s["photos"], ("texte",)) for id_, s in siennes.items()}


def en_modeles(siennes: dict[str, dict], masque: Masque) -> list[dict]:
    """Pour l'IA qui met en scène : ce qu'on y voit, jamais le code."""
    return [{"id": id_, "images": s["photos"], "champs": ["texte"], "montre": masque.cacher(f"{s['nom']}. {s['phrase']}")} for id_, s in siennes.items()]


def copier(siennes: dict[str, dict], scenes: list[dict]) -> dict:
    """Ce qu'un visuel garde : la copie de celles qu'il montre."""
    montrees = {s["modele"] for s in scenes}
    return {"scenes": scenes, "sur_mesure": {id_: s for id_, s in siennes.items() if id_ in montrees}}
