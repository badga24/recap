"""Fabrique le programme cliquable, pour le système sur lequel on le lance.

    python outils/construire.py               le programme, dans dist/
    python outils/construire.py --raccourci   et l'ajoute au menu des applications (Linux)
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
RESSOURCES = ["conception/schema.sql", "liens.md", "guides", "marques", "lecteur", "interface/dist"]


def lancer(*commande: str, dossier: Path = RACINE) -> None:
    subprocess.run(commande, cwd=dossier, check=True)


def construire() -> Path:
    npm = shutil.which("npm") or sys.exit("npm est nécessaire pour construire l'interface.")
    interface = RACINE / "interface"
    if not (interface / "node_modules").is_dir():
        lancer(npm, "ci", dossier=interface)
    lancer(npm, "run", "build", dossier=interface)

    donnees = []
    for r in RESSOURCES:
        source = RACINE / r
        cible = r if source.is_dir() else str(Path(r).parent)
        donnees += ["--add-data", f"{source}{os.pathsep}{cible}"]
    lancer(sys.executable, "-m", "PyInstaller", "--noconfirm", "--clean", "--onefile", "--windowed",
           "--collect-all", "mediapipe.tasks.c", "--name", "recap", "--specpath", "build", "--log-level", "WARN",
           *donnees, "src/recap/__main__.py")
    if sys.platform == "darwin":
        return RACINE / "dist/recap.app"
    return RACINE / "dist" / ("recap.exe" if sys.platform == "win32" else "recap")


def ajouter_raccourci(programme: Path) -> None:
    if not sys.platform.startswith("linux"):
        sys.exit("Raccourci automatique sous Linux seulement. Ailleurs, double-clique sur le programme.")
    dossier = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "applications"
    dossier.mkdir(parents=True, exist_ok=True)
    raccourci = dossier / "recap.desktop"
    raccourci.write_text(
        "[Desktop Entry]\nType=Application\nName=Recap\nComment=Le récap de ton groupe\n"
        f'Exec="{programme}"\nTerminal=false\nCategories=Graphics;Photography;\n', encoding="utf-8")
    print("Raccourci ajouté :", raccourci)


if __name__ == "__main__":
    programme = construire()
    print("Programme prêt :", programme)
    if "--raccourci" in sys.argv[1:]:
        ajouter_raccourci(programme)
