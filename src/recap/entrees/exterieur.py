"""L'adresse en ligne : un second serveur, qui ne connaît que le MCP et les partages, et le tunnel qui y mène.

L'interface et les photos restent sur l'autre serveur : le tunnel ne peut pas y arriver.
"""
import json
import logging
import re
import socket
import subprocess
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, PlainTextResponse

from recap.communs.erreurs import Introuvable
from recap.domaines.connexions import connexions
from recap.domaines.visuels import visuels
from recap.entrees.routes.commun import Base, Donnees
from recap.socle import langues, systeme

PORT = 8757  # fixe si possible : une adresse à soi doit pouvoir y mener
_ADRESSE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")
_ATTENTE = 40
_SECURITE = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
             "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store"}


class OuvertureImpossible(Exception):
    """Le message est montré tel quel au créateur."""


def creer_app_publique(chemin_base: Path, donnees: Path) -> FastAPI:
    from recap.entrees.routes.connexions import routes_mcp
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.base, app.state.donnees = chemin_base, donnees

    @app.middleware("http")
    async def entetes(requete: Request, suite):
        reponse = await suite(requete)
        reponse.headers.update(_SECURITE)
        return reponse

    app.include_router(routes_mcp(en_ligne=True))

    def absent(message: str) -> PlainTextResponse:
        return PlainTextResponse(langues.traduire(message, langues.lire(donnees)), status_code=404)

    @app.get("/r/{jeton}")
    def regarder(jeton: str, c: Base, dossier: Donnees):
        creation = connexions.creation_partagee(c, jeton)
        try:
            if creation is not None:
                return HTMLResponse(visuels.en_page(c, dossier, creation)[0])
        except Introuvable:
            pass
        return absent("Ce lien n'existe pas ou n'est plus valable.")

    @app.exception_handler(404)
    def rien(*_):
        return absent("Il n'y a rien ici.")
    return app


def lire_adresse(donnees: Path) -> str | None:
    """L'adresse fixe du créateur, s'il en a une."""
    try:
        return json.loads((donnees / "adresse.json").read_text(encoding="utf-8"))["adresse"]
    except (OSError, ValueError, KeyError, TypeError):
        return None


def garder_adresse(donnees: Path, adresse: str | None) -> None:
    if adresse is None:
        (donnees / "adresse.json").unlink(missing_ok=True)
        return
    a = urlsplit(adresse.strip())
    if a.scheme != "https" or not a.hostname or a.query or a.fragment or a.username:
        raise OuvertureImpossible("L'adresse doit ressembler à https://recap.exemple.fr")
    (donnees / "adresse.json").write_text(json.dumps({"adresse": f"https://{a.netloc}{a.path.rstrip('/')}"}), encoding="utf-8")


class Exterieur:
    """Fermé par défaut. Ouvert par le créateur, jusqu'à ce qu'il ferme ou quitte l'app."""

    def __init__(self, chemin_base: Path, donnees: Path):
        self._base, self._donnees = chemin_base, donnees
        self._verrou = threading.Lock()
        self._serveur: uvicorn.Server | None = None
        self._tunnel: subprocess.Popen | None = None
        self._fils: threading.Thread | None = None
        self._eveil = systeme.Eveil()
        self._garde = None
        self._adresse: str | None = None
        self.port: int | None = None

    def etat(self) -> dict:
        if self._tunnel and self._tunnel.poll() is not None:  # le tunnel est tombé
            self.fermer()
        return {"ouverte": self._serveur is not None, "adresse": self._adresse, "port": self.port, "fixe": lire_adresse(self._donnees),
                "tunnel_installe": systeme.trouver("cloudflared") is not None}

    def ouvrir(self) -> dict:
        with self._verrou:
            if self._serveur is None:
                fixe = lire_adresse(self._donnees)
                programme = None if fixe else systeme.trouver("cloudflared")
                if not fixe and not programme:
                    raise OuvertureImpossible("Il faut installer cloudflared, ou donner une adresse à toi qui mène à cet ordinateur.")
                try:
                    self._demarrer()
                    self._adresse = fixe or self._percer(programme)
                except BaseException:
                    self._arreter()
                    raise
                self._garde = self._eveil.garder()
                self._garde.__enter__()
        return self.etat()

    def fermer(self) -> None:
        with self._verrou:
            self._arreter()

    def _demarrer(self) -> None:
        prise = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            prise.bind(("127.0.0.1", PORT))
        except OSError:
            prise.bind(("127.0.0.1", 0))
        self.port = prise.getsockname()[1]
        app = creer_app_publique(self._base, self._donnees)
        self._serveur = uvicorn.Server(uvicorn.Config(app, log_config=None, access_log=False, timeout_graceful_shutdown=2))
        self._fils = threading.Thread(target=self._serveur.run, kwargs={"sockets": [prise]}, name="exterieur", daemon=True)
        self._fils.start()

    def _percer(self, programme: str) -> str:
        """Un tunnel Cloudflare sans compte : son adresse change à chaque ouverture."""
        self._tunnel = subprocess.Popen([programme, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{self.port}"], stdin=subprocess.DEVNULL,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
                                        env=systeme.environnement(), creationflags=systeme.SANS_FENETRE)
        trouvee: list[str] = []

        def lire(tunnel: subprocess.Popen) -> None:
            for ligne in tunnel.stderr:  # lu jusqu'au bout : un tuyau plein bloquerait le tunnel
                if not trouvee and (m := _ADRESSE.search(ligne)):
                    trouvee.append(m[0])
        threading.Thread(target=lire, args=(self._tunnel,), daemon=True).start()
        fin = time.monotonic() + _ATTENTE
        while time.monotonic() < fin and self._tunnel.poll() is None:
            if trouvee:
                return trouvee[0]
            time.sleep(0.1)
        raise OuvertureImpossible("Le tunnel ne s'est pas ouvert. Vérifie ta connexion à Internet, puis réessaie.")

    def _arreter(self) -> None:
        if self._tunnel:
            self._tunnel.terminate()
            try:
                self._tunnel.wait(5)
            except subprocess.TimeoutExpired:
                self._tunnel.kill()
        if self._serveur:
            self._serveur.should_exit = True
            self._fils.join(5)
            if self._fils.is_alive():
                logging.warning("Le serveur extérieur tarde à s'arrêter.")
        if self._garde:
            self._garde.__exit__(None, None, None)
        self._serveur = self._tunnel = self._fils = self._garde = self._adresse = self.port = None
