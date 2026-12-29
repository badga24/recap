"""La langue choisie par le créateur, et les textes du serveur dans cette langue.

Le serveur écrit en français. Ce qui est montré est traduit au dernier moment, à la sortie : un message gardé dans la base suit donc
la langue du moment. Une table par langue, en.py pour l'anglais.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

from recap.socle.langues import en

FRANCAIS = "fr"
TABLES = {"en": en.TEXTES}
NOMS = {FRANCAIS: "français", "en": "anglais"}  # comme on les dit à un modèle : les consignes sont en français
_TROU = re.compile(r"\{\}")


def lire(donnees: Path) -> str:
    try:
        langue = json.loads((donnees / "langue.json").read_text(encoding="utf-8"))["langue"]
    except (OSError, ValueError, KeyError, TypeError):
        return FRANCAIS
    return langue if langue in NOMS else FRANCAIS


def garder(donnees: Path, langue: str) -> None:
    (donnees / "langue.json").write_text(json.dumps({"langue": langue}), encoding="utf-8")


def dire(modele: str, langue: str, *valeurs: object) -> str:
    """Un texte à trous : dire("{} moments sur {}", langue, 6, 8)."""
    reste = iter(valeurs)
    return _TROU.sub(lambda _: str(next(reste)), TABLES.get(langue, {}).get(modele, modele))


def traduire(texte: str | None, langue: str) -> str | None:
    """Un texte déjà rempli : on retrouve d'où il vient, et ce qui était dans ses trous. Inconnu, il reste tel quel."""
    if not texte or langue not in TABLES:
        return texte
    if exact := TABLES[langue].get(texte):
        return exact
    for forme, traduit in _formes(langue):
        if m := forme.fullmatch(texte):
            reste = iter(m.groups())
            return _TROU.sub(lambda _: traduire(next(reste), langue), traduit)
    return texte


@lru_cache
def _formes(langue: str) -> list[tuple[re.Pattern, str]]:
    """Les textes à trous, le plus précis d'abord."""
    a_trous = sorted((t for t in TABLES[langue] if "{}" in t), key=lambda t: -len(t))
    return [(re.compile("(.*?)".join(map(re.escape, _TROU.split(t))), re.S), TABLES[langue][t]) for t in a_trous]
