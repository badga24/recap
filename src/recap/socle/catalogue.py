"""Ce qui est livré avec l'app : les familles, les types de lien de liens.md, les moteurs et les guides."""
import json
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

FAMILLES = {
    "visages": ("Visages", "image"),  # aucun type de lien : cette famille crée les apparitions
    "positions": ("Positions", "image"),
    "expressions": ("Expressions", "image"),
    "postures": ("Postures et gestes", "image"),
    "activites": ("Activités", "image"),
    "relations": ("Relations", "image"),
    "scene": ("Scène", "image"),
    "textes": ("Textes", "texte"),
}
# On ne peut rien dire de quelqu'un avant de l'avoir trouvé sur l'image.
PREREQUIS = dict.fromkeys(("positions", "expressions", "postures", "activites", "relations"), "visages")
_FAMILLE_PAR_SERIE = {
    "place": "positions", "expression": "expressions", "yeux": "expressions", "regard": "expressions",
    "posture": "postures", "pose": "postures", "cadre": "scene",
}
_FAMILLE_PAR_TYPE = {
    "est_coupe_par_le_cadre": "positions", "est_seul_sur_l_image": "positions", "est_a_cote_de": "positions",
    "est_flou": "expressions",
    "leve_le_pouce": "postures", "croise_les_bras": "postures", "leve_les_bras": "postures",
    "montre_du_doigt": "postures", "montre_ses_biceps": "postures",
    "rapporte_une_decision": "textes", "rapporte_un_imprevu": "textes",
}
_FAMILLE_PAR_SECTION = {1: "activites", 2: "relations", 3: "textes", 4: "scene"}
RECIPROQUES = {"est_a_cote_de", "parle_avec", "rit_avec", "trinque_avec"}

VISION = ["expressions", "postures", "activites", "relations", "scene"]
LANGAGE = ["textes", "raconter", "mettre_en_scene", "deduire_marque", "decorer"]

# Les moteurs que l'app connaît d'avance : nom, genre, réglages, travaux.
MOTEURS = [
    ("Recap", "local", {}, ["positions", "filmer"]),
    ("Visages", "local", {"modeles": ["visages"]}, ["visages"]),
    ("MediaPipe visage", "local", {"modeles": ["expressions"]}, ["expressions"]),
    ("MediaPipe posture", "local", {"modeles": ["postures"]}, ["postures"]),
    ("Claude Code", "commande", {"programme": "claude"}, VISION + LANGAGE),
    ("Codex", "commande", {"programme": "codex"}, VISION + LANGAGE),
]


@dataclass(frozen=True)
class TypeLien:
    id: str
    famille_id: str
    libelle: str
    serie: str | None
    concerne: str
    precise: str
    reciproque: int
    fiabilite: str


def identifiant(nom: str) -> str:
    nom = re.sub(r"\(.*?\)", "", nom)
    nom = unicodedata.normalize("NFD", nom).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", nom.replace("'", " ").lower()).strip("_")


def lire_types(texte: str) -> list[TypeLien]:
    types: list[TypeLien] = []
    section, colonnes = 0, None
    for ligne in texte.splitlines():
        if titre := re.match(r"## (?:(\d+)\.)?", ligne):
            section, colonnes = int(titre[1] or 0), None
        if section not in _FAMILLE_PAR_SECTION or not ligne.startswith("|"):
            continue
        cases = [c.strip() for c in ligne.strip().strip("|").split("|")]
        if colonnes is None:
            colonnes = cases
            continue
        if set(cases[0]) <= {"-", ":"}:
            continue
        case = dict(zip(colonnes, cases, strict=True))
        id_, serie = identifiant(case["Type de lien"]), case.get("Série") or None
        precision = case.get("Précision", "")
        types.append(TypeLien(
            id=id_,
            famille_id=_FAMILLE_PAR_TYPE.get(id_) or _FAMILLE_PAR_SERIE.get(serie) or _FAMILLE_PAR_SECTION[section],
            libelle=re.sub(r"\s*\(.*?\)", "", case["Type de lien"]),
            serie=serie,
            concerne="extrait" if section == 4 else "personne",
            precise=next((p for p in ("personne", "texte") if precision.startswith(p)), "rien"),
            reciproque=int(id_ in RECIPROQUES),
            fiabilite=case["Fiabilité"],
        ))
    return types


def lire_ton(chemin: Path) -> tuple[str, str, str]:
    texte = chemin.read_text(encoding="utf-8")
    nom = re.search(r"^# Guide ?: (.+)$", texte, re.M)[1].strip()
    return nom, texte, "{}"


def lire_marque(chemin: Path) -> tuple[str, str, str]:
    texte = chemin.read_text(encoding="utf-8")
    nom = re.search(r"^# Marque : (.+)$", texte, re.M)[1].strip()
    libre = " ".join(ligne[1:].strip() for ligne in texte.splitlines() if ligne.startswith(">"))
    reglages = json.loads(re.search(r"```json\n(.*?)```", texte, re.S)[1])
    return nom, libre, json.dumps(reglages, ensure_ascii=False)
