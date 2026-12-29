"""Vérifie que la version est plus récente que celle d'une autre branche.

    python scripts/verifier_version.py origin/master
"""
import re
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
FICHIER = "src/recap/__init__.py"


def lire(texte: str) -> tuple[int, ...]:
    trouve = re.search(r'^__version__ = "(\d+)\.(\d+)\.(\d+)"$', texte, re.M)
    if not trouve:
        sys.exit(f"Version illisible dans {FICHIER} : le format attendu est X.Y.Z.")
    return tuple(map(int, trouve.groups()))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ancien = subprocess.run(["git", "show", f"{sys.argv[1]}:{FICHIER}"], cwd=RACINE, check=True,
                            capture_output=True, text=True, encoding="utf-8").stdout
    avant, ici = lire(ancien), lire((RACINE / FICHIER).read_text(encoding="utf-8"))
    ecrire = lambda v: ".".join(map(str, v))
    if ici <= avant:
        sys.exit(f"La version {ecrire(ici)} doit dépasser {ecrire(avant)}. Change-la dans {FICHIER}.")
    print(f"Nouvelle version : {ecrire(avant)} -> {ecrire(ici)}")
