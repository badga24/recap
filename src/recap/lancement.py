"""Point d'entrée : démarre le serveur local et ouvre le navigateur."""
import argparse
import json
import logging
import os
import socket
import sys
import threading
import time
import urllib.request
import webbrowser

import uvicorn

from recap import __version__
from recap.chemins import dossier_donnees
from recap.serveur import creer_app

PORT = 8756


def recap_repond(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/etat", timeout=2) as r:
            return json.load(r).get("app") == "recap"
    except (OSError, ValueError, AttributeError):
        return False


def reserver(port: int) -> socket.socket:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(("127.0.0.1", port))
    except OSError:
        s.close()
        raise
    return s


def ouvrir_navigateur(port: int) -> None:
    if getattr(sys, "frozen", False) and sys.platform.startswith("linux"):
        # PyInstaller impose ses bibliothèques aux programmes lancés, ce qui peut casser le navigateur.
        origine = os.environ.get("LD_LIBRARY_PATH_ORIG")
        if origine is None:
            os.environ.pop("LD_LIBRARY_PATH", None)
        else:
            os.environ["LD_LIBRARY_PATH"] = origine
    webbrowser.open(f"http://127.0.0.1:{port}")


def ouvrir_quand_pret(port: int) -> None:
    for _ in range(100):
        if recap_repond(port):
            ouvrir_navigateur(port)
            return
        time.sleep(0.1)
    logging.error("Le serveur n'a pas répondu à temps.")


def main() -> None:
    options = argparse.ArgumentParser(prog="recap", description="Lance Recap.")
    options.add_argument("--sans-navigateur", action="store_true", help="ne pas ouvrir le navigateur")
    options.add_argument("--port", type=int, default=PORT)
    options.add_argument("--version", action="version", version=__version__)
    choix = options.parse_args()

    donnees = dossier_donnees()
    # Un programme lancé par double-clic n'a pas de terminal : le journal va dans un fichier.
    logging.basicConfig(filename=donnees / "recap.log", level=logging.INFO, encoding="utf-8",
                        format="%(asctime)s %(levelname)s %(message)s")
    try:
        prise = reserver(choix.port)
    except OSError:
        if recap_repond(choix.port):  # déjà lancé : on rouvre l'onglet
            if not choix.sans_navigateur:
                ouvrir_navigateur(choix.port)
            return
        prise = reserver(0)  # port pris par un autre programme
    port = prise.getsockname()[1]

    try:
        serveur: uvicorn.Server

        def quitter() -> None:
            serveur.should_exit = True

        app = creer_app(donnees / "recap.db", quitter)
        serveur = uvicorn.Server(uvicorn.Config(app, log_config=None, timeout_graceful_shutdown=3))
        if not choix.sans_navigateur:
            threading.Thread(target=ouvrir_quand_pret, args=(port,), daemon=True).start()
        logging.info("Recap %s sur le port %s", __version__, port)
        serveur.run(sockets=[prise])
    except Exception:
        logging.exception("Recap s'est arrêté")
        raise
