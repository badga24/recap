"""La liste de ce que l'app repère : la voir, renommer un lien livré, l'écarter, et revenir à la version livrée."""
import sqlite3
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from recap.communs import choix_liens
from recap.communs.erreurs import Introuvable
from recap.domaines.evenements.liens import groupe_de
from recap.domaines.evenements.sur_mesure import verifier_nom
from recap.socle.base import en_une_fois
from recap.socle.langues import FRANCAIS, traduire


class Choix(BaseModel):
    libelle: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] | None = None  # vide : celui de l'app
    ecarte: bool = False


def lister(c: sqlite3.Connection, langue: str = FRANCAIS) -> list[dict]:
    """Groupe par groupe, les liens livrés puis ceux du créateur. Un lien livré qu'il a remplacé laisse la place à sa version.
    « livre » : le nom d'origine ; vide pour un lien du créateur. « fixe » : l'app s'en sert, son sens ne change pas."""
    noms, caches = choix_liens.libelles(c, langue), choix_liens.ecartes(c)
    groupes = {f["id"]: {"id": f["id"], "nom": traduire(f["nom"], langue), "type_extrait": f["type_extrait"], "types": []}
               for f in c.execute("SELECT id, nom, type_extrait FROM famille WHERE perso = 0 AND actif = 1 AND id <> 'visages' ORDER BY rowid")}
    remplaces = {r["remplace"] for r in c.execute(
        "SELECT x.remplace FROM choix_lien x JOIN type_lien t ON t.id = x.type_lien_id AND t.actif = 1 WHERE x.remplace IS NOT NULL")}
    for t in c.execute("""SELECT t.*, f.type_extrait, f.perso, x.groupe FROM type_lien t JOIN famille f ON f.id = t.famille_id
                          LEFT JOIN choix_lien x ON x.type_lien_id = t.id WHERE t.actif = 1 ORDER BY f.perso, t.rowid"""):
        if t["id"] in remplaces:
            continue
        id_, nom = groupe_de(t)
        groupe = groupes.setdefault(id_, {"id": id_, "nom": traduire(nom, langue), "type_extrait": t["type_extrait"], "types": []})
        groupe["types"].append({"id": t["id"], "libelle": noms[t["id"]], "livre": None if t["perso"] else traduire(t["libelle"], langue),
                                "ecarte": t["id"] in caches, "fixe": not t["perso"] and choix_liens.sens_fixe(t),
                                "concerne": t["concerne"], "precise": t["precise"]})
    return list(groupes.values())


def choisir(c: sqlite3.Connection, id_: str, x: Choix) -> None:
    """Sans nom et pas écarté : la version livrée. Ce qui est déjà relevé reste dans la base, et revient avec lui."""
    with en_une_fois(c):
        t = c.execute("SELECT id, libelle FROM type_lien WHERE id = ? AND actif = 1 AND cree_le IS NULL", (id_,)).fetchone()
        if not t or c.execute("SELECT 1 FROM choix_lien WHERE remplace = ?", (id_,)).fetchone():
            raise Introuvable("Ce lien n'existe plus. Recharge la page.")
        libelle = None if x.libelle in (None, "", t["libelle"]) else x.libelle
        if not x.ecarte:
            verifier_nom(c, libelle or t["libelle"], id_)
        if libelle is None and not x.ecarte:
            c.execute("DELETE FROM choix_lien WHERE type_lien_id = ?", (id_,))
        else:
            c.execute("""INSERT INTO choix_lien(type_lien_id, libelle, ecarte) VALUES (?, ?, ?)
                         ON CONFLICT(type_lien_id) DO UPDATE SET libelle = excluded.libelle, ecarte = excluded.ecarte""", (id_, libelle, x.ecarte))
