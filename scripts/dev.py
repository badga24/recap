"""Lance l'app pour travailler dessus : le serveur et l'interface, avec une seule commande.

    python scripts/dev.py                      ouvre l'app dans le navigateur
    python scripts/dev.py --sans-navigateur    sans ouvrir d'onglet

L'interface se met à jour toute seule. Le serveur redémarre quand son code change.
Ctrl+C, ou « Couper l'app » dans l'app, arrête les deux.
"""
import argparse
import shutil
import signal
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
INTERFACE = RACINE / "interface"
SERVEUR, VITE = 8756, 5173  # interface/vite.config.ts envoie /api vers le premier
ADRESSE = f"http://127.0.0.1:{VITE}"
# Ce que le serveur lit à son démarrage. Le lecteur est relu à chaque page.
SURVEILLES = ["src/recap/**/*.py", "conception/schema.sql", "liens.md", "guides/**/*.md", "marques/*.md"]


def empreinte(racine: Path = RACINE) -> dict[Path, int]:
    """La date de chaque fichier surveillé : elle change dès qu'un fichier est modifié, ajouté ou supprimé."""
    dates = {}
    for motif in SURVEILLES:
        for fichier in racine.glob(motif):
            try:
                dates[fichier] = fichier.stat().st_mtime_ns
            except FileNotFoundError:  # supprimé entre-temps
                pass
    return dates


def repond(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(1)
        return s.connect_ex(("127.0.0.1", port)) == 0


def lancer_serveur() -> subprocess.Popen:
    # À part du terminal : Ctrl+C n'arrive qu'à ce script, qui arrête le serveur proprement.
    return subprocess.Popen([sys.executable, "-m", "recap", "--sans-navigateur"], cwd=RACINE, start_new_session=True)


def lancer_interface() -> subprocess.Popen:
    node = shutil.which("node") or sys.exit("Node est nécessaire pour lancer l'interface.")
    if not (INTERFACE / "node_modules").is_dir():
        npm = shutil.which("npm") or sys.exit("npm est nécessaire pour installer l'interface.")
        subprocess.run([npm, "ci"], cwd=INTERFACE, check=True)
    # Vite s'arrête quand son entrée se ferme : il ne reste donc pas seul si ce script est tué.
    return subprocess.Popen([node, "node_modules/vite/bin/vite.js", "--port", str(VITE), "--strictPort"],
                            cwd=INTERFACE, stdin=subprocess.PIPE)


def arreter(processus: subprocess.Popen | None) -> None:
    if processus is None or processus.poll() is not None:
        return
    processus.terminate()
    try:
        processus.wait(10)
    except subprocess.TimeoutExpired:
        processus.kill()
        processus.wait()


def travailler(navigateur: bool) -> None:
    serveur = interface = None
    try:
        interface = lancer_interface()
        vu = empreinte()
        serveur = lancer_serveur()
        en_panne = False
        while True:
            time.sleep(1)
            if interface.poll() is not None:
                sys.exit("L'interface s'est arrêtée.")
            if navigateur and repond(SERVEUR) and repond(VITE):
                webbrowser.open(ADRESSE)
                navigateur = False
            if (ici := empreinte()) != vu:
                vu, en_panne = ici, False
                print("Le code du serveur a changé : il redémarre.", flush=True)
                arreter(serveur)
                serveur = lancer_serveur()
            elif not en_panne and (code := serveur.poll()) is not None:
                if code == 0:
                    print("L'app a été coupée.")
                    return
                en_panne = True
                print("Le serveur s'est arrêté sur une erreur. Il redémarrera au prochain changement du code.", flush=True)
    finally:
        arreter(serveur)
        arreter(interface)


def main() -> None:
    options = argparse.ArgumentParser(description="Lance l'app pour travailler dessus.")
    options.add_argument("--sans-navigateur", action="store_true", help="ne pas ouvrir le navigateur")
    choix = options.parse_args()
    try:
        from recap.socle.chemins import dossier_donnees
    except ModuleNotFoundError:
        sys.exit("Lance ce script avec le Python du projet : .venv/bin/python scripts/dev.py")

    if repond(SERVEUR):
        sys.exit(f"Le port {SERVEUR} est déjà pris, sans doute par Recap. Coupe l'app, puis relance.")
    if repond(VITE):
        sys.exit(f"Le port {VITE} est déjà pris, sans doute par un autre « npm run dev ». Arrête-le, puis relance.")
    # Un terminal fermé ou un arrêt demandé passe aussi par le nettoyage.
    for nom in ("SIGTERM", "SIGHUP"):
        if hasattr(signal, nom):
            signal.signal(getattr(signal, nom), lambda *_: sys.exit(0))

    print(f"App          : {ADRESSE}\nBibliothèque : {ADRESSE}/bibliotheque.html\n"
          f"Données      : {dossier_donnees()}\nCtrl+C pour tout arrêter.\n", flush=True)
    try:
        travailler(not choix.sans_navigateur)
    except KeyboardInterrupt:
        print()


if __name__ == "__main__":
    main()
