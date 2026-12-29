"""L'accès depuis un autre appareil du même wifi : un second serveur devant la même app, et la liste de qui est entré.

Fermé par défaut. Ouvert par le créateur, jusqu'à ce qu'il ferme ou quitte l'app : rien n'est gardé d'une fois sur l'autre.
La porte qui vérifie chaque demande est dans porte_wifi.py.
"""
import hashlib
import io
import logging
import re
import secrets
import socket
import threading
import time
from datetime import UTC, datetime
from pathlib import Path

import segno
import uvicorn
from starlette.types import ASGIApp

from recap.entrees.porte_wifi import ENTREE, Porte
from recap.socle import systeme

PORT = 8758  # fixe si possible : un pare-feu peut alors le laisser passer une fois pour toutes
_LETTRES = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"  # sans 0, 1, I ni O, qui se confondent
_DUREE_CODE = 10 * 60
_ATTENTE = 5
_ESSAIS = 10  # avec 40 bits de hasard, deviner un code en dix essais est hors de portée
_APPAREILS = (("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"),
              ("Macintosh", "Mac"), ("CrOS", "Chromebook"), ("Linux", "Linux"))


class WifiImpossible(Exception):
    """Le message est montré tel quel au créateur."""


def _empreinte(jeton: str) -> str:
    return hashlib.sha256(jeton.encode()).hexdigest()


class Wifi:
    def __init__(self, app: ASGIApp, donnees: Path):
        self._app, self._donnees = app, donnees
        self._ouverture = threading.Lock()  # ouvrir et fermer, l'un après l'autre
        self._acces = threading.Lock()  # le code et les appareils : jamais gardé longtemps, la porte l'attend
        self._serveur: uvicorn.Server | None = None
        self._fils: threading.Thread | None = None
        self._ip: str | None = None
        self._eveil = systeme.Eveil()
        self._garde = None
        self._code, self._expire, self._essais = "", 0.0, 0
        self._appareils: dict[str, dict] = {}  # empreinte du jeton -> l'appareil
        self._numero = 0
        self.port: int | None = None

    # ---- Pour le créateur, sur son ordinateur ----

    def etat(self) -> dict:
        with self._ouverture:
            # Un autre réseau, ou plus de réseau : l'adresse affichée ne mène plus ici.
            if self._serveur and (self._ip not in systeme.adresses_locales() or not self._fils.is_alive()):
                self._arreter()
            if self._serveur is None:
                return {"ouvert": False, "adresse": None, "code": None, "qr": None, "appareils": []}
            adresse = f"http://{self._ip}:{self.port}"
            with self._acces:
                if time.monotonic() >= self._expire:
                    self._nouveau_code()
                code = f"{self._code[:4]}-{self._code[4:]}"
                appareils = [{k: a[k] for k in ("id", "nom", "depuis")} for a in self._appareils.values()]
        # Le code est après le « # » : le navigateur ne l'envoie pas en ouvrant la page.
        return {"ouvert": True, "adresse": adresse, "code": code, "qr": _qr(f"{adresse}{ENTREE}#{code}"), "appareils": appareils}

    def ouvrir(self) -> dict:
        with self._ouverture:
            if self._serveur is None:
                if not (adresses := systeme.adresses_locales()):
                    raise WifiImpossible("Cet ordinateur n'est relié à aucun réseau local. Connecte-le à ton wifi, puis réessaie.")
                self._demarrer(adresses[0])
        return self.etat()

    def fermer(self) -> None:
        with self._ouverture:
            self._arreter()

    def couper(self, id_: int) -> None:
        with self._acces:
            self._appareils = {e: a for e, a in self._appareils.items() if a["id"] != id_}

    def _demarrer(self, ip: str) -> None:
        prise = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            # Sur cette seule adresse, et pas sur toutes : les autres réseaux de l'ordinateur (VPN, Docker) ne sont pas concernés.
            try:
                prise.bind((ip, PORT))
            except OSError:
                prise.bind((ip, 0))
        except OSError as e:
            prise.close()
            raise WifiImpossible("L'accès par le wifi n'a pas pu s'ouvrir. Réessaie dans un instant.") from e
        self._ip, self.port = ip, prise.getsockname()[1]
        porte = Porte(self._app, self, f"{ip}:{self.port}", self._donnees)
        # lifespan : l'app a déjà démarré, derrière le premier serveur.
        self._serveur = uvicorn.Server(uvicorn.Config(porte, log_config=None, access_log=False, lifespan="off", ws="none",
                                                      timeout_graceful_shutdown=2))
        self._fils = threading.Thread(target=self._serveur.run, kwargs={"sockets": [prise]}, name="wifi", daemon=True)
        self._fils.start()
        fin = time.monotonic() + _ATTENTE
        while not self._serveur.started and self._fils.is_alive() and time.monotonic() < fin:
            time.sleep(0.02)
        self._garde = self._eveil.garder()
        self._garde.__enter__()

    def _arreter(self) -> None:
        with self._acces:  # d'abord les accès : une demande qui arrive pendant l'arrêt est déjà refusée
            self._appareils.clear()
            self._code, self._expire = "", 0.0
        if self._serveur:
            self._serveur.should_exit = True
            self._fils.join(_ATTENTE)
            if self._fils.is_alive():
                logging.warning("Le serveur du wifi tarde à s'arrêter.")
        if self._garde:
            self._garde.__exit__(None, None, None)
        self._serveur = self._fils = self._garde = self._ip = self.port = None

    # ---- Pour la porte ----

    def entrer(self, code: str, navigateur: str, ancien: str | None = None) -> str | None:
        """Le jeton du nouvel appareil si le code est bon. Un code ne sert qu'une fois."""
        propose = re.sub(r"[^0-9A-Z]", "", code.upper())
        with self._acces:
            if not self._code or time.monotonic() >= self._expire:
                return None
            if not secrets.compare_digest(propose, self._code):
                self._essais += 1
                if self._essais >= _ESSAIS:
                    self._nouveau_code()
                return None
            self._nouveau_code()
            if ancien:  # le même appareil, qui a scanné de nouveau
                self._appareils.pop(_empreinte(ancien), None)
            jeton = secrets.token_urlsafe(32)
            self._numero += 1
            nom = next((n for signe, n in _APPAREILS if signe in navigateur), "Un appareil")
            self._appareils[_empreinte(jeton)] = {"id": self._numero, "nom": nom, "depuis": datetime.now(UTC).isoformat(timespec="seconds")}
            return jeton

    def reconnaitre(self, jeton: str | None) -> bool:
        with self._acces:
            return jeton is not None and _empreinte(jeton) in self._appareils

    def _nouveau_code(self) -> None:
        self._code = "".join(secrets.choice(_LETTRES) for _ in range(8))
        self._expire, self._essais = time.monotonic() + _DUREE_CODE, 0


def _qr(texte: str) -> str:
    """En SVG, noir sur blanc même en mode sombre : certains appareils photo ne lisent pas l'inverse."""
    sortie = io.BytesIO()
    segno.make(texte, error="m", micro=False).save(sortie, kind="svg", light="#fff", border=3, omitsize=True, xmldecl=False)
    return sortie.getvalue().decode()
