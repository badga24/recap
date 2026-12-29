"""Remplace les noms par des variables avant tout envoi à un modèle, et l'inverse à l'affichage.

Rien ne part vers un modèle sans passer par ici.
"""
import re
import sqlite3
import unicodedata
from collections.abc import Iterable, Mapping

# Des prénoms qui sont aussi des mots : reconnus seulement avec une majuscule.
_AUSSI_DES_MOTS = set("""ambre ange aurore blanche capucine cerise claire clement constance desire fidele fleur france
iris jade jasmin juste lys marguerite marin max melodie modeste noel olive parfait perle pierre prune rose victoire
violette""".split())
_H_MUET = ("hadrien", "hector", "helene", "henri", "hermine", "herve", "hilaire", "hippolyte", "honor", "horace",
           "hortense", "hubert", "hugo", "hugues", "huguette")
VARIABLE = re.compile(r"\{p(\d+)\}")
_AVEC_E = re.compile(r"\b(d|qu|jusqu|lorsqu|puisqu|quoiqu)(e\s+|['’]\s*)\{p(\d+)\}", re.I)
_INCONNU = "quelqu'un"


def plier(texte: str) -> str:
    """Sans accents ni majuscules, un caractère pour un : les positions restent valables."""
    return "".join(unicodedata.normalize("NFD", x)[0].lower()[:1] or x for x in texte)


class Masque:
    """Connaît tous les noms de la base. Un nom partagé est attribué d'après le contexte, sinon à personne."""

    def __init__(self, c: sqlite3.Connection, participants: Iterable[int] = ()):
        self._participants = set(participants)
        self._qui: dict[str, set[int]] = {}
        for p in c.execute("SELECT id, prenom, nom FROM personne"):
            self._ajouter(p["prenom"], p["id"])
            if p["nom"]:
                self._ajouter(f"{p['prenom']} {p['nom']}", p["id"])
                self._ajouter(f"{p['nom']} {p['prenom']}", p["id"])
                if len(p["nom"]) >= 3:  # « B. » se retrouverait partout
                    self._ajouter(p["nom"], p["id"])
        for id_, affiche in prenoms(c).items():  # « Karim B. », comme l'app l'écrit
            self._ajouter(affiche, id_)
        for a in c.execute("SELECT personne_id, texte FROM alias"):
            self._ajouter(a["texte"], a["personne_id"])
        formes = sorted(self._qui, key=len, reverse=True)
        self._motif = re.compile(
            r"(?<!\w)(?:" + "|".join(r"[\s-]+".join(map(re.escape, f.split())) for f in formes) + r")(?!\w)"
        ) if formes else None

    def _ajouter(self, nom: str, id_: int) -> None:
        if forme := self._forme(nom):
            self._qui.setdefault(forme, set()).add(id_)

    @staticmethod
    def _forme(nom: str) -> str:
        return " ".join(re.split(r"[\s-]+", plier(unicodedata.normalize("NFC", nom)))).strip()

    def _trouver(self, texte: str):
        for m in self._motif.finditer(plier(texte)) if self._motif else ():
            forme = self._forme(m[0])
            if forme not in _AUSSI_DES_MOTS or texte[m.start()].isupper():
                yield m.start(), m.end(), self._qui[forme]

    def _choisir(self, candidats: set[int], concernees: set[int]) -> int | None:
        for groupe in (candidats, candidats & concernees, candidats & self._participants):
            if len(groupe) == 1:
                return next(iter(groupe))
        return None

    def cacher(self, texte: str, concernees: Iterable[int] = ()) -> str:
        texte = unicodedata.normalize("NFC", texte)
        concernees, morceaux, fin = set(concernees), [], 0
        for debut, apres, candidats in self._trouver(texte):
            qui = self._choisir(candidats, concernees)
            morceaux += [texte[fin:debut], _INCONNU if qui is None else f"{{p{qui}}}"]
            fin = apres
        return "".join([*morceaux, texte[fin:]])

    def cites(self, texte: str, concernees: Iterable[int] = ()) -> list[int]:
        return variables(self.cacher(texte, concernees))

    def noms_en_clair(self, texte: str) -> list[str]:
        """Ce qu'un modèle n'aurait pas dû écrire : il ne connaît que les variables."""
        texte = unicodedata.normalize("NFC", texte)
        return [texte[d:f] for d, f, _ in self._trouver(texte)]


def variables(texte: str) -> list[int]:
    return list(dict.fromkeys(int(n) for n in VARIABLE.findall(texte)))


def prenoms(c: sqlite3.Connection) -> dict[int, str]:
    """Le prénom à afficher ; deux Karim deviennent « Karim B. » et « Karim D. »."""
    lignes = c.execute("SELECT id, prenom, nom FROM personne").fetchall()
    combien: dict[str, int] = {}
    for p in lignes:
        combien[plier(p["prenom"])] = combien.get(plier(p["prenom"]), 0) + 1
    return {p["id"]: f"{p['prenom']} {p['nom'][0].upper()}." if p["nom"] and combien[plier(p["prenom"])] > 1 else p["prenom"]
            for p in lignes}


def _s_elide(nom: str) -> bool:
    plie = plier(nom)
    return plie[:1] in "aeiouyœæ" and not re.match(r"y[aeiou]", plie) or plie.startswith(_H_MUET)


def montrer(texte: str, noms: Mapping[int, str]) -> str:
    """Remet les prénoms, et corrige l'élision : « de {p4} » devient « d'Anna »."""
    def elider(m: re.Match) -> str:
        nom = noms.get(int(m[3]), _INCONNU)
        return f"{m[1]}'{nom}" if _s_elide(nom) else f"{m[1]}e {nom}"
    return VARIABLE.sub(lambda m: noms.get(int(m[1]), _INCONNU), _AVEC_E.sub(elider, texte))
