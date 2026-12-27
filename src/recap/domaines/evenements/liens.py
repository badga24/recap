"""Les liens faits à la main : qui est sur une photo ou dans une anecdote, et ce qu'on y voit ou lit."""
import sqlite3
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from recap.communs import choix_liens
from recap.communs.erreurs import Introuvable
from recap.communs.extraits import CITATION_MAX, TEXTE_MAX, quitter_sans_image, verifier_personnes
from recap.socle.base import en_une_fois
from recap.socle.langues import FRANCAIS, traduire


SUR_MESURE = "Sur mesure"


class LienRefuse(Exception):
    """Le message est montré tel quel au créateur."""


class FicheLien(BaseModel):
    type: str
    personne: int | None = None  # vide = le lien concerne la source entière
    autre: int | None = None
    texte: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


def groupe_de(t: sqlite3.Row) -> tuple[str, str]:
    """Où un lien s'affiche : sa famille, celle où le créateur l'a rangé, ou « Sur mesure ». Rend l'identifiant du groupe et son nom."""
    if not t["perso"]:
        return t["famille_id"], ""
    return (t["groupe"], "") if t["groupe"] else (f"sur_mesure_{t['type_extrait']}", SUR_MESURE)


def catalogue(c: sqlite3.Connection, langue: str = FRANCAIS) -> list[dict]:
    """Les liens qu'on peut relever, groupe par groupe, dans l'ordre de liens.md. Ceux du créateur viennent ensuite, dans son groupe s'il en a choisi un."""
    noms, caches = choix_liens.libelles(c, langue), choix_liens.ecartes(c)
    groupes = {f["id"]: {"id": f["id"], "nom": traduire(f["nom"], langue), "type_extrait": f["type_extrait"], "types": []}
               for f in c.execute("SELECT id, nom, type_extrait FROM famille WHERE actif = 1 AND perso = 0 ORDER BY rowid")}
    for t in c.execute("""SELECT t.id, t.famille_id, t.serie, t.concerne, t.precise, f.type_extrait, f.perso, x.groupe
                          FROM type_lien t JOIN famille f ON f.id = t.famille_id LEFT JOIN choix_lien x ON x.type_lien_id = t.id
                          WHERE t.actif = 1 ORDER BY f.perso, t.rowid"""):
        if t["id"] in caches:
            continue
        id_, nom = groupe_de(t)
        groupe = groupes.setdefault(id_, {"id": id_, "nom": traduire(nom, langue), "type_extrait": t["type_extrait"], "types": []})
        groupe["types"].append({"id": t["id"], "libelle": noms[t["id"]], **{k: t[k] for k in ("serie", "concerne", "precise")}})
    return list(groupes.values())


def compter(c: sqlite3.Connection, evenement_id: int) -> dict[int, int]:
    """Le nombre de liens utilisés, par extrait."""
    return {n["extrait_id"]: n["nb"] for n in c.execute(
        """SELECT extrait_id, COUNT(*) AS nb FROM lien_retenu
           WHERE extrait_id IN (
             SELECT e.id FROM extrait e LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
             WHERE :e IN (f.evenement_id, a.evenement_id))
             AND type_lien_id NOT IN (SELECT type_lien_id FROM choix_lien WHERE ecarte = 1)
           GROUP BY extrait_id""", {"e": evenement_id})}


def evenements_analyses(c: sqlite3.Connection) -> set[int]:
    """Ceux où des liens ont été cherchés par un modèle, ou relevés à la main. Trouver les visages ne suffit pas : cela ne dit rien à raconter."""
    return {e["evenement_id"] for e in c.execute(
        """SELECT DISTINCT COALESCE(f.evenement_id, a.evenement_id) AS evenement_id
           FROM extrait e LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
           WHERE e.id IN (
             SELECT t.extrait_id FROM tache t JOIN session s ON s.id = t.session_id
             WHERE t.etat = 'terminee' AND s.ecartee = 0 AND t.famille_id IN (SELECT famille_id FROM type_lien)
             UNION SELECT extrait_id FROM lien WHERE session_id IS NULL AND retire = 0)""")}


def extraits(c: sqlite3.Connection, evenement_id: int) -> list[dict]:
    """Les photos, les images de vidéo et les passages de document, puis les anecdotes."""
    return [dict(e) for e in c.execute(
        """SELECT * FROM (
             SELECT e.id, e.type, e.debut_ms, f.id AS fichier_id, f.nom_origine AS nom, f.mime_type,
                    substr(f.empreinte, 1, 12) AS marque
             FROM extrait e JOIN fichier f ON f.id = e.fichier_id WHERE f.evenement_id = :e
             ORDER BY f.pris_le IS NULL, f.pris_le, f.id, e.ordre)
           UNION ALL SELECT * FROM (
             SELECT e.id, e.type, NULL, NULL, NULL, NULL, NULL
             FROM extrait e JOIN anecdote a ON a.id = e.anecdote_id WHERE a.evenement_id = :e ORDER BY a.id DESC)""",
        {"e": evenement_id})]


def ouvrir(c: sqlite3.Connection, extrait_id: int) -> dict:
    extrait = _extrait(c, extrait_id)
    # Les personnes concernées par une anecdote sont d'avance dans son texte.
    presentes = c.execute(
        """SELECT p.id, p.prenom, p.nom, MAX(concernee) AS concernee FROM (
             SELECT COALESCE(a.personne_id, g.personne_id) AS personne_id, 0 AS concernee
             FROM apparition a LEFT JOIN grappe g ON g.id = a.grappe_id WHERE a.extrait_id = :e
             UNION ALL SELECT personne_id, 1 FROM anecdote_personne WHERE anecdote_id = :a
           ) JOIN personne p ON p.id = personne_id
           GROUP BY p.id ORDER BY p.prenom COLLATE NOCASE, p.nom COLLATE NOCASE, p.id""",
        {"e": extrait_id, "a": extrait["anecdote_id"]})
    liens = c.execute(
        """SELECT id, type_lien_id AS type, personne_id AS personne, autre_personne_id AS autre, texte
           FROM lien_retenu WHERE extrait_id = ? AND (apparition_id IS NULL OR personne_id IS NOT NULL)
           ORDER BY id""", (extrait_id,))
    return {"id": extrait["id"], "type": extrait["type"], "texte": extrait["texte"],
            "personnes": [{**dict(p), "concernee": bool(p["concernee"])} for p in presentes],
            "liens": [dict(li) for li in liens]}


def placer(c: sqlite3.Connection, extrait_id: int, personne_id: int) -> None:
    """Sur une image, la personne entre aussi dans l'événement."""
    with en_une_fois(c):
        _extrait(c, extrait_id)
        verifier_personnes(c, {personne_id})
        _apparition(c, extrait_id, personne_id)
        c.executemany("INSERT OR IGNORE INTO participation(evenement_id, personne_id) VALUES (?, ?)",
                      [(e, personne_id) for e in _evenement_de_l_image(c, extrait_id)])


def _evenement_de_l_image(c: sqlite3.Connection, extrait_id: int) -> set[int]:
    """Vide pour un texte."""
    return {e["evenement_id"] for e in c.execute(
        "SELECT f.evenement_id FROM extrait e JOIN fichier f ON f.id = e.fichier_id WHERE e.id = ? AND e.type = 'image'", (extrait_id,))}


def enlever(c: sqlite3.Connection, extrait_id: int, personne_id: int) -> None:
    """Seulement ce que le créateur a placé. Ses liens partent avec."""
    with en_une_fois(c):
        if not c.execute("DELETE FROM apparition WHERE extrait_id = ? AND personne_id = ? AND session_id IS NULL",
                         (extrait_id, personne_id)).rowcount:
            raise Introuvable("Cette personne n'est pas ici.")
        quitter_sans_image(c, personne_id, _evenement_de_l_image(c, extrait_id))


def creer(c: sqlite3.Connection, extrait_id: int, f: FicheLien) -> int:
    with en_une_fois(c):
        extrait = _extrait(c, extrait_id)
        type_ = c.execute(
            """SELECT t.*, f.type_extrait FROM type_lien t JOIN famille f ON f.id = t.famille_id
               WHERE t.id = ? AND t.actif = 1 AND NOT EXISTS (SELECT 1 FROM choix_lien WHERE type_lien_id = t.id AND ecarte = 1)""",
            (f.type,)).fetchone()
        texte = _verifier(extrait, type_, f)
        verifier_personnes(c, {p for p in (f.personne, f.autre) if p is not None})
        choix_liens.noter_absents(c, extrait_id)
        id_ = _affirmer(c, extrait_id, type_, f.personne, f.autre, texte)
        if type_["reciproque"]:
            _affirmer(c, extrait_id, type_, f.autre, f.personne, texte)
    return id_


def retirer(c: sqlite3.Connection, id_: int) -> None:
    """Le lien est gardé et marqué faux : il ne reviendra pas, même si un modèle le retrouve."""
    with en_une_fois(c):
        lien = c.execute(
            """SELECT l.*, t.reciproque FROM lien_juge l JOIN type_lien t ON t.id = l.type_lien_id
               WHERE l.id = ?""", (id_,)).fetchone()
        if not lien:
            raise Introuvable("Ce lien n'existe plus. Recharge la page.")
        c.execute("UPDATE lien SET retire = 1 WHERE id IN (SELECT id FROM lien_juge WHERE cle = ?)", (lien["cle"],))
        if lien["reciproque"]:
            c.execute(
                """UPDATE lien SET retire = 1 WHERE id IN (
                     SELECT id FROM lien_juge WHERE extrait_id = ? AND type_lien_id = ?
                       AND personne_id = ? AND autre_personne_id = ?)""",
                (lien["extrait_id"], lien["type_lien_id"], lien["autre_personne_id"], lien["personne_id"]))


# ---- Relecture des liens incertains ----

def a_relire(c: sqlite3.Connection, evenement_id: int, langue: str = FRANCAIS) -> list[dict]:
    """Ceux que plusieurs modèles ont trouvés d'abord, puis image par image. Les inconnus attendent d'avoir un nom."""
    noms = choix_liens.libelles(c, langue)
    return [{**dict(li), "libelle": noms[li["type"]]} for li in c.execute(
        """SELECT r.id, r.type_lien_id AS type, t.concerne, r.extrait_id, r.personne_id AS personne, r.autre_personne_id AS autre,
                  r.texte, r.nb_sessions, a.x, a.y, a.largeur, a.hauteur, e.type AS source
           FROM lien_a_relire r JOIN type_lien t ON t.id = r.type_lien_id JOIN lien l ON l.id = r.id
           JOIN extrait e ON e.id = r.extrait_id LEFT JOIN apparition a ON a.id = l.apparition_id
           LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote n ON n.id = e.anecdote_id
           WHERE :e IN (f.evenement_id, n.evenement_id) AND (t.concerne = 'extrait' OR r.personne_id IS NOT NULL)
             AND (l.autre_apparition_id IS NULL OR r.autre_personne_id IS NOT NULL)
             AND (t.reciproque = 0 OR r.personne_id < r.autre_personne_id)
             AND r.type_lien_id NOT IN (SELECT type_lien_id FROM choix_lien WHERE ecarte = 1)
           ORDER BY r.nb_sessions DESC, r.extrait_id, r.personne_id, r.id""", {"e": evenement_id})]


def confirmer(c: sqlite3.Connection, id_: int) -> None:
    """Le même lien, créé cette fois par le créateur."""
    li = c.execute("SELECT * FROM lien_juge WHERE id = ?", (id_,)).fetchone()
    if not li:
        raise Introuvable("Ce lien n'existe plus. Recharge la page.")
    with en_une_fois(c):
        type_ = c.execute("SELECT * FROM type_lien WHERE id = ?", (li["type_lien_id"],)).fetchone()
        _affirmer(c, li["extrait_id"], type_, li["personne_id"], li["autre_personne_id"], li["texte"])
        if type_["reciproque"]:
            _affirmer(c, li["extrait_id"], type_, li["autre_personne_id"], li["personne_id"], li["texte"])


def _extrait(c: sqlite3.Connection, id_: int) -> sqlite3.Row:
    e = c.execute("SELECT id, type, texte, anecdote_id FROM extrait WHERE id = ?", (id_,)).fetchone()
    if not e:
        raise Introuvable("Cette photo ou cette anecdote n'existe plus.")
    return e


def _verifier(extrait: sqlite3.Row, type_: sqlite3.Row | None, f: FicheLien) -> str | None:
    """Rend la précision en texte, espaces remis au propre."""
    if not type_ or type_["type_extrait"] != extrait["type"]:
        raise LienRefuse("Ce lien n'existe pas pour cette source.")
    if (f.personne is not None) != (type_["concerne"] == "personne"):
        raise LienRefuse("Ce lien concerne une personne." if f.personne is None else "Ce lien ne concerne personne en particulier.")
    if (f.autre is not None) != (type_["precise"] == "personne"):
        raise LienRefuse("Il faut dire avec qui." if f.autre is None else "Ce lien ne se précise pas avec une personne.")
    if f.autre is not None and f.autre == f.personne:
        raise LienRefuse("Une personne ne peut pas être liée à elle-même.")
    texte = " ".join((f.texte or "").split())
    if bool(texte) != (type_["precise"] == "texte"):
        raise LienRefuse("Ce lien ne se précise pas avec un texte." if texte else "Il manque la précision.")
    maximum = CITATION_MAX if type_["id"] == "a_dit" else TEXTE_MAX
    if len(texte) > maximum:
        raise LienRefuse(f"La précision est trop longue : {maximum} caractères au plus.")
    if type_["id"] == "a_dit" and texte not in " ".join(extrait["texte"].split()):
        raise LienRefuse("Une citation doit être dans l'anecdote, mot pour mot.")
    return texte or None


def _apparition(c: sqlite3.Connection, extrait_id: int, personne_id: int) -> int:
    deja = c.execute(
        """SELECT a.id FROM apparition a LEFT JOIN grappe g ON g.id = a.grappe_id
           WHERE a.extrait_id = ? AND COALESCE(a.personne_id, g.personne_id) = ? ORDER BY a.id""",
        (extrait_id, personne_id)).fetchone()
    return deja["id"] if deja else c.execute(
        "INSERT INTO apparition(extrait_id, personne_id) VALUES (?, ?)", (extrait_id, personne_id)).lastrowid


def _affirmer(c: sqlite3.Connection, extrait_id: int, type_: sqlite3.Row, personne: int | None, autre: int | None,
              texte: str | None) -> int:
    """Le créateur dit que c'est vrai : son lien remplace ce qu'il avait dit dans la même série."""
    qui = personne and _apparition(c, extrait_id, personne)
    avec = autre and _apparition(c, extrait_id, autre)
    memes = c.execute(
        """SELECT id, session_id FROM lien_juge
           WHERE extrait_id = ? AND type_lien_id = ? AND personne_id IS ? AND autre_personne_id IS ? AND texte IS ?
             AND (apparition_id IS NULL) = ?""",
        (extrait_id, type_["id"], personne, autre, texte, personne is None)).fetchall()
    c.executemany("UPDATE lien SET retire = 0 WHERE id = ?", [(m["id"],) for m in memes])
    id_ = next((m["id"] for m in memes if m["session_id"] is None), None) or c.execute(
        """INSERT INTO lien(type_lien_id, extrait_id, apparition_id, autre_apparition_id, texte)
           VALUES (?, ?, ?, ?, ?)""", (type_["id"], extrait_id, qui, avec, texte)).lastrowid
    if type_["serie"]:  # retirés et non effacés : une histoire qui s'appuie dessus sera signalée à revoir
        c.execute(
            """UPDATE lien SET retire = 1 WHERE id IN (
                 SELECT id FROM lien_juge WHERE extrait_id = ? AND serie = ? AND session_id IS NULL
                   AND personne_id IS ? AND (apparition_id IS NULL) = ? AND id <> ?)""",
            (extrait_id, type_["serie"], personne, personne is None, id_))
    return id_
