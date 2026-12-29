"""Ce qui dépend de l'ordinateur : lancer un programme, l'empêcher de s'endormir, connaître sa puissance."""
import contextlib
import glob
import ipaddress
import os
import platform
import re
import shutil
import socket
import subprocess
import sys
import threading
from pathlib import Path

import psutil

SANS_FENETRE = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # Windows : pas de terminal qui clignote
# Une app lancée par double-clic ne connaît pas toujours les dossiers ajoutés par le terminal.
_AUSSI = ["~/.local/bin", "~/.claude/local", "~/.bun/bin", "~/.npm-global/bin", "/opt/homebrew/bin", "/usr/local/bin",
          "~/.nvm/versions/node/*/bin", "~/AppData/Roaming/npm"]
# Les cartes réseau qui ne mènent pas au wifi de la maison : conteneurs, machines virtuelles, VPN.
_VIRTUELLES = re.compile(r"docker|br-|veth|virbr|vmnet|vmware|vbox|virtualbox|vethernet|bridge|tun|tap|utun|wg|ppp|tailscale|zt", re.I)


def _chemins() -> str:
    en_plus = [d for motif in _AUSSI for d in sorted(glob.glob(os.path.expanduser(motif)), reverse=True)]
    return os.pathsep.join([os.environ.get("PATH", ""), *en_plus])


def trouver(programme: str) -> str | None:
    return shutil.which(programme, path=_chemins())


def environnement() -> dict[str, str]:
    """Pour les programmes lancés par l'app : PyInstaller impose ses bibliothèques, ce qui peut les casser."""
    env = {**os.environ, "PATH": _chemins()}
    if getattr(sys, "frozen", False) and sys.platform.startswith("linux"):
        origine = env.pop("LD_LIBRARY_PATH_ORIG", None)
        env.pop("LD_LIBRARY_PATH", None)
        if origine is not None:
            env["LD_LIBRARY_PATH"] = origine
    return env


class Eveil:
    """Demande au système de ne pas se mettre en veille tant qu'un calcul tourne, s'il le permet."""

    def __init__(self) -> None:
        self._combien, self._verrou = 0, threading.Lock()
        self._programme: subprocess.Popen | None = None

    @contextlib.contextmanager
    def garder(self):
        with self._verrou:
            self._combien += 1
            if self._combien == 1:
                self._commencer()
        try:
            yield
        finally:
            with self._verrou:
                self._combien -= 1
                if self._combien == 0:
                    self._finir()

    def _commencer(self) -> None:
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
            return
        commande = (["caffeinate", "-i"] if sys.platform == "darwin" else
                    ["systemd-inhibit", "--what=idle:sleep", "--who=Recap", "--why=Calcul en cours", "sleep", "infinity"])
        if shutil.which(commande[0]):
            with contextlib.suppress(OSError):
                self._programme = subprocess.Popen(commande, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                                   stderr=subprocess.DEVNULL, env=environnement())

    def _finir(self) -> None:
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.kernel32.SetThreadExecutionState(0x80000000)
        elif self._programme:
            self._programme.terminate()
            self._programme.wait()
            self._programme = None


def appareil(donnees: Path) -> dict:
    disque = shutil.disk_usage(donnees)
    return {"systeme": f"{platform.system()} {platform.release()}", "coeurs": psutil.cpu_count(logical=False) or os.cpu_count(),
            "memoire_go": round(psutil.virtual_memory().total / 2**30, 1),
            "disque_libre_go": round(disque.free / 2**30, 1), "carte_graphique": _carte_graphique()}


def _carte_graphique() -> str | None:
    if sys.platform == "darwin" and platform.machine() == "arm64":
        return "Apple, mémoire partagée"
    if not (outil := shutil.which("nvidia-smi")):
        return None
    try:
        r = subprocess.run([outil, "--query-gpu=name,memory.total", "--format=csv,noheader"], capture_output=True,
                           text=True, timeout=5, creationflags=SANS_FENETRE)
        return r.stdout.strip().splitlines()[0] if r.returncode == 0 and r.stdout.strip() else None
    except (OSError, subprocess.TimeoutExpired):
        return None


def adresses_locales() -> list[str]:
    """Les adresses de cet ordinateur sur son réseau local, la plus probable d'abord."""
    actives = {nom for nom, carte in psutil.net_if_stats().items() if carte.isup and not _VIRTUELLES.match(nom)}
    trouvees = [a.address for nom, adresses in psutil.net_if_addrs().items() if nom in actives
                for a in adresses if a.family == socket.AF_INET and _privee(a.address)]
    with contextlib.suppress(OSError), socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(("192.0.2.1", 9))  # n'envoie rien : le système dit seulement par quelle carte il passerait
        principale = s.getsockname()[0]
        trouvees.sort(key=lambda a: a != principale)
    return trouvees


def _privee(adresse: str) -> bool:
    a = ipaddress.ip_address(adresse)
    return a.is_private and not a.is_loopback and not a.is_link_local
