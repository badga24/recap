"""Qui a le droit de dépendre de qui dans le serveur. Les couches sont expliquées dans src/recap/README.md."""
import ast

import pytest

from recap.socle.chemins import ressource

# Chaque couche, et celles qu'elle peut utiliser en plus d'elle-même.
COUCHES = {
    "lancement": {"entrees", "socle"},
    "entrees": {"domaines", "communs", "moteurs", "socle"},
    "domaines": {"communs", "moteurs", "socle"},
    "communs": {"moteurs", "socle"},
    "moteurs": {"socle"},
    "socle": set(),
}
SRC = ressource("src/recap")


def importe(texte: str) -> list[list[str]]:
    """Les modules de Recap utilisés, même par un import caché dans une fonction : ["domaines", "recaps", "calculs"]."""
    chemins = []
    for n in ast.walk(ast.parse(texte)):
        if isinstance(n, ast.Import):
            chemins += [a.name for a in n.names]
        elif isinstance(n, ast.ImportFrom):
            assert n.level == 0, "Un import s'écrit en entier : from recap.communs import masque"
            chemins += [f"{n.module}.{a.name}" for a in n.names]
    return [c.split(".")[1:] for c in chemins if c.startswith("recap.")]


def interdits(texte: str, ici: str) -> list[str]:
    """« ici » : le chemin depuis src/recap/, sans extension."""
    moi, refus = ici.split("/"), []
    for la in importe(texte):
        if la[0] not in COUCHES:  # from recap import __version__
            continue
        if la[0] != moi[0] and la[0] not in COUCHES[moi[0]]:
            refus.append(f"{ici} ne peut pas utiliser {'.'.join(la)} : « {moi[0]} » ne connaît pas « {la[0]} »")
        elif moi[0] == la[0] == "domaines" and la[1] != moi[1]:
            refus.append(f"{ici} ne peut pas utiliser {'.'.join(la)} : ce qui sert à deux domaines va dans communs/")
    return refus


def fichiers():
    return [(f.relative_to(SRC).with_suffix("").as_posix(), f.read_text(encoding="utf-8"))
            for f in sorted(SRC.rglob("*.py")) if f.parent != SRC or f.stem == "lancement"]


def test_chaque_module_est_dans_une_couche():
    assert {ici.split("/")[0] for ici, _ in fichiers()} == set(COUCHES)
    assert {f.stem for f in SRC.glob("*.py")} == {"__init__", "__main__", "lancement"}


def test_le_serveur_respecte_ses_couches():
    assert [r for ici, texte in fichiers() for r in interdits(texte, ici)] == []


@pytest.mark.parametrize("ici, ligne, refuse", [
    ("domaines/recaps/recaps", "from recap.domaines.visuels import films", True),
    ("domaines/recaps/recaps", "from recap.domaines import visuels", True),
    ("domaines/recaps/recaps", "from recap.domaines.recaps.calculs import Matiere", False),
    ("domaines/recaps/recaps", "def f():\n    from recap.entrees import mcp", True),
    ("communs/sessions", "import recap.domaines.analyse.releve", True),
    ("moteurs/local", "from recap.communs import masque", True),
    ("socle/base", "from recap import moteurs", True),
    ("entrees/serveur", "from recap import __version__, moteurs", False),
])
def test_la_verification_voit_les_ecarts(ici, ligne, refuse):
    assert bool(interdits(ligne, ici)) is refuse
