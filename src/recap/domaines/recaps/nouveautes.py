"""Ce qui est arrivé depuis qu'une histoire a été écrite. Elle reste juste, elle est seulement incomplète : rien à voir avec « à revoir ».

Compte ce qui peut servir à une histoire : une anecdote ou un document dès son ajout, une photo ou une vidéo dès son premier lien utilisable.
"""
import json
import sqlite3
from collections import Counter, defaultdict
from collections.abc import Iterable
from typing import NamedTuple

from recap.communs.creations import HISTOIRE
from recap.communs.masque import Masque

# Une histoire note ce qu'elle a lu : ses événements, et quand. Avant cette note, on part de la dernière version écrite par un modèle :
# une correction à la main n'a rien lu de plus.
_LU_LE = """COALESCE(json_extract(h.contenu, '$.lu.le'), (
  SELECT MAX(v.cree_le) FROM creation v WHERE v.recap_id = h.recap_id AND v.type = h.type AND v.personne_id IS h.personne_id
    AND v.partie IS NULL AND v.session_id IS NOT NULL AND v.version <= h.version), h.cree_le)"""

_NOUVEAU = f"""
WITH histoire AS MATERIALIZED (
  SELECT h.recap_id, h.personne_id, {_LU_LE} AS le, json_extract(h.contenu, '$.lu.evenements') AS evenements
  FROM creation h WHERE h.type = :histoire AND h.partie IS NULL AND h.choisie = 1 AND (:recap IS NULL OR h.recap_id = :recap)
), utilisable AS MATERIALIZED (
  SELECT l.extrait_id, MIN(l.cree_le) AS le
  FROM lien l JOIN type_lien t ON t.id = l.type_lien_id
  LEFT JOIN session s ON s.id = l.session_id
  LEFT JOIN apparition a ON a.id = l.apparition_id LEFT JOIN grappe g ON g.id = a.grappe_id
  WHERE l.retire = 0 AND IFNULL(s.ecartee, 0) = 0 AND (l.session_id IS NULL OR t.fiabilite <> 'C')
    AND l.type_lien_id NOT IN (SELECT type_lien_id FROM choix_lien WHERE ecarte = 1)
    AND (l.apparition_id IS NULL OR COALESCE(a.personne_id, g.personne_id) IS NOT NULL)
  GROUP BY l.extrait_id
), matiere AS MATERIALIZED (  -- une ligne par fichier ou anecdote : une vidéo donne beaucoup d'images
  SELECT MIN(e.id) AS extrait_id, e.fichier_id, e.anecdote_id, f.mime_type, COALESCE(f.evenement_id, a.evenement_id) AS evenement_id,
         MIN(CASE WHEN e.type = 'texte' THEN COALESCE(f.ajoute_le, a.cree_le) ELSE u.le END) AS le
  FROM extrait e LEFT JOIN fichier f ON f.id = e.fichier_id LEFT JOIN anecdote a ON a.id = e.anecdote_id
  LEFT JOIN utilisable u ON u.extrait_id = e.id
  GROUP BY e.fichier_id, e.anecdote_id
)
SELECT h.recap_id, h.personne_id, m.fichier_id, m.anecdote_id, m.mime_type
FROM histoire h JOIN recap_extrait r ON r.recap_id = h.recap_id JOIN matiere m ON m.extrait_id = r.extrait_id
WHERE m.le IS NOT NULL AND (:evenement IS NULL OR m.evenement_id = :evenement)
  AND (m.le > h.le OR h.evenements IS NOT NULL AND m.evenement_id NOT IN (SELECT value FROM json_each(h.evenements)))"""


class Nouveau(NamedTuple):
    genre: str  # 'photo', 'video', 'document', 'anecdote'
    id: int


def lecture(c: sqlite3.Connection, creation_id: int) -> dict:
    """Ce qu'une version a lu, pour celle qui la reprend sans rien lire de plus. Sans événements : on ne les connaît pas."""
    h = c.execute(f"SELECT {_LU_LE} AS le, json_extract(h.contenu, '$.lu.evenements') AS evenements FROM creation h WHERE h.id = ?",
                  (creation_id,)).fetchone()
    return {"evenements": h["evenements"] and json.loads(h["evenements"]), "le": h["le"]}


def par_histoire(c: sqlite3.Connection, recap: int | None = None, evenement: int | None = None) -> dict[int, dict[int | None, set[Nouveau]]]:
    """Récap -> histoire choisie (vide = le groupe) -> ce qui la concerne et qu'elle n'a pas lu. « evenement » : seulement ce qui vient de lui."""
    trouves: dict[int, dict[int | None, set[Nouveau]]] = defaultdict(lambda: defaultdict(set))
    qui = _Concernes(c)
    for n in c.execute(_NOUVEAU, {"histoire": HISTOIRE, "recap": recap, "evenement": evenement}).fetchall():
        if n["personne_id"] is None or n["personne_id"] in qui.de(n):
            trouves[n["recap_id"]][n["personne_id"]].add(Nouveau(_genre(n["mime_type"]), n["fichier_id"] or n["anecdote_id"]))
    return trouves


def compter(nouveaux: Iterable[Nouveau]) -> dict[str, int]:
    """{"photo": 12, "anecdote": 1}. Vide s'il n'y a rien de nouveau."""
    return dict(Counter(n.genre for n in nouveaux))


def _genre(mime: str | None) -> str:
    return "anecdote" if mime is None else {"image": "photo", "video": "video"}.get(mime.split("/")[0], "document")


class _Concernes:
    """Qui on voit sur un fichier, ou de qui parle un texte, comme pour écrire une histoire."""

    def __init__(self, c: sqlite3.Connection):
        self._c = c
        self._vus: dict[int, set[int]] | None = None
        self._masques: dict[int, Masque] = {}
        self._cites: dict[tuple, set[int]] = {}

    def de(self, n: sqlite3.Row) -> set[int]:
        if _genre(n["mime_type"]) in ("photo", "video"):
            if self._vus is None:
                self._vus = defaultdict(set)
                for a in self._c.execute("SELECT fichier_id, personne_id FROM album"):
                    self._vus[a["fichier_id"]].add(a["personne_id"])
            return self._vus.get(n["fichier_id"], set())
        cle = n["recap_id"], n["fichier_id"], n["anecdote_id"]
        if cle not in self._cites:
            concernees = {a["personne_id"] for a in self._c.execute("SELECT personne_id FROM anecdote_personne WHERE anecdote_id = ?", (n["anecdote_id"],))}
            textes = self._c.execute("SELECT texte FROM extrait WHERE type = 'texte' AND (fichier_id = ? OR anecdote_id = ?)",
                                     (n["fichier_id"], n["anecdote_id"]))
            self._cites[cle] = concernees.union(*(self._masque(n["recap_id"]).cites(e["texte"], concernees) for e in textes))
        return self._cites[cle]

    def _masque(self, recap: int) -> Masque:
        """Un prénom partagé se comprend d'après les participants du récap."""
        if recap not in self._masques:
            self._masques[recap] = Masque(self._c, [p["personne_id"] for p in self._c.execute(
                "SELECT p.personne_id FROM participation p JOIN recap_evenement x ON x.evenement_id = p.evenement_id WHERE x.recap_id = ?", (recap,))])
        return self._masques[recap]
