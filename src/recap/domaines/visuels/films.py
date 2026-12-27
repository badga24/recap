"""La vidéo MP4 d'un visuel : un navigateur invisible joue la page image par image, ffmpeg les assemble."""
import base64
import json
import logging
import os
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from collections import deque
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from pathlib import Path
from queue import SimpleQueue

import imageio_ffmpeg
from websockets.exceptions import WebSocketException
from websockets.sync.client import connect

from recap.communs.creations import VISUEL
from recap.communs.erreurs import Introuvable
from recap.domaines.visuels import musiques, visuels
from recap.socle import base, systeme

LARGEUR, HAUTEUR, IPS = 1080, 1920, 30
ONGLETS = 2 if (os.cpu_count() or 2) < 12 else 3  # plusieurs passages filmés en même temps
# Sans fenêtre, Chrome n'utilise pas la carte graphique sous Linux si on ne le lui demande pas.
_CARTE = ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] if sys.platform.startswith("linux") else []
_NOMS = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser", "chrome", "msedge")
_MAC = ("Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium")
_WINDOWS = (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe", r"BraveSoftware\Brave-Browser\Application\brave.exe")


_PRETE = "(async () => { while (!globalThis.recap) await new Promise(r => setTimeout(r, 50)); await recap.pret })()"


class FilmImpossible(Exception):
    """Le message est montré tel quel au créateur."""


class _Annule(Exception):
    pass


def navigateur() -> str | None:
    if sys.platform == "darwin":
        for d in (Path("/Applications"), Path.home() / "Applications"):
            for n in _MAC:
                if (p := d / f"{n}.app/Contents/MacOS/{n}").is_file():
                    return str(p)
    if sys.platform == "win32":
        for variable in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
            for fin in _WINDOWS:
                if (racine := os.environ.get(variable)) and (p := Path(racine) / fin).is_file():
                    return str(p)
    return next((p for n in _NOMS if (p := systeme.trouver(n))), None)


def _navigateur_ou_erreur() -> str:
    if not (programme := navigateur()):
        raise FilmImpossible("Il faut Chrome, Edge, Brave ou Chromium sur cet ordinateur pour faire la vidéo.")
    return programme


class _Onglet:
    """Une page dans un navigateur sans fenêtre, avec un profil vide jeté à la fin."""

    _carte = _CARTE  # partagé : s'il n'y a pas de carte, on ne l'apprend qu'une fois

    def __init__(self, programme: str, page: Path, profil: Path, echelle: float = 1):
        carte, self._echelle = self._carte, echelle
        self._ouvrir(programme, page, profil, carte)
        if carte and not self._dessine():
            # Lui demander une carte qu'il n'a pas bloque ses dessins. Sans cette demande, il s'en passe.
            logging.info("Pas de carte graphique utilisable : la vidéo se fera sans.")
            self.fermer()
            _Onglet._carte = []
            self._ouvrir(programme, page, profil.with_name(f"{profil.name}-sans-carte"), [])

    def _dessine(self) -> bool:
        """Une toile seule ne prouve rien : sans carte, Chrome en réussit parfois une, puis bloque les suivantes. WebGL, lui, a besoin de la carte."""
        try:
            return self.demander("Runtime.evaluate", 8, returnByValue=True, expression="""(() => {
                const g = document.createElement("canvas").getContext("webgl");
                const nom = g?.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL;
                if (!g || /swiftshader|llvmpipe|softpipe|software/i.test(g.getParameter(nom ?? g.RENDERER))) return false;
                const x = Object.assign(document.createElement("canvas"), { width: 600, height: 600 }).getContext("2d");
                x.fillRect(0, 0, 600, 600);
                return x.getImageData(5, 5, 1, 1).data[3] === 255;
            })()""")["result"].get("value") is True
        except TimeoutError:
            return False

    def _ouvrir(self, programme: str, page: Path, profil: Path, carte: list[str]) -> None:
        self._n = 0
        self._processus = subprocess.Popen(
            [programme, "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--mute-audio",
             "--disable-background-networking", "--hide-scrollbars", "--remote-debugging-port=0", f"--user-data-dir={profil}",
             f"--window-size={LARGEUR},{HAUTEUR}", *carte, page.as_uri()],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=systeme.environnement(), creationflags=systeme.SANS_FENETRE)
        try:
            port = self._port(profil / "DevToolsActivePort")
            self._ws = connect(self._adresse(port), max_size=None, proxy=None)
            self.demander("Emulation.setDeviceMetricsOverride", width=LARGEUR, height=HAUTEUR, deviceScaleFactor=self._echelle, mobile=True)
        except BaseException:
            self._arreter()
            raise

    def _port(self, fichier: Path) -> int:
        for _ in range(200):
            if fichier.is_file() and (lignes := fichier.read_text().splitlines()):
                return int(lignes[0])
            if self._processus.poll() is not None:
                break
            time.sleep(0.1)
        raise FilmImpossible("Le navigateur ne s'est pas ouvert. Ferme-le puis réessaie.")

    @staticmethod
    def _adresse(port: int) -> str:
        import httpx2
        for _ in range(100):
            onglets = httpx2.get(f"http://127.0.0.1:{port}/json", trust_env=False).json()
            if page := next((o for o in onglets if o["type"] == "page" and o["url"].startswith("file:")), None):
                return page["webSocketDebuggerUrl"]
            time.sleep(0.1)
        raise FilmImpossible("Le navigateur n'a pas ouvert la page.")

    def demander(self, methode: str, delai: float = 60, /, **parametres) -> dict:
        self._n += 1
        self._ws.send(json.dumps({"id": self._n, "method": methode, "params": parametres}))
        while True:
            recu = json.loads(self._ws.recv(timeout=delai))
            if recu.get("id") == self._n:
                if "error" in recu:
                    raise FilmImpossible(f"Le navigateur a refusé : {recu['error'].get('message')}")
                return recu["result"]

    def calculer(self, expression: str, delai: float = 60):
        r = self.demander("Runtime.evaluate", delai, expression=expression, awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in r:
            raise FilmImpossible("La page n'a pas pu être jouée.")
        return r["result"].get("value")

    def image(self) -> bytes:
        return base64.b64decode(self.demander("Page.captureScreenshot", format="jpeg", quality=92, optimizeForSpeed=True)["data"])

    def _arreter(self) -> None:
        self._processus.terminate()
        try:
            self._processus.wait(10)
        except subprocess.TimeoutExpired:
            self._processus.kill()
            self._processus.wait()

    def fermer(self) -> None:
        try:
            self._ws.close()
        finally:
            self._arreter()


@contextmanager
def jouer(html: str, echelle: float = 1) -> Iterator[_Onglet]:
    """Une page prête à jouer, dans un navigateur sans fenêtre. « echelle » : la taille des images, par rapport à la vidéo."""
    programme = _navigateur_ou_erreur()
    # Ailleurs que dans le dossier de données : certains navigateurs n'ont pas le droit d'y lire.
    with tempfile.TemporaryDirectory(prefix="recap-", ignore_cleanup_errors=True) as t:
        page = Path(t) / "page.html"
        page.write_text(html, encoding="utf-8")
        onglet = _Onglet(programme, page, Path(t) / "profil", echelle)
        try:
            onglet.calculer(_PRETE)
            yield onglet
        finally:
            onglet.fermer()


def _lot(onglet: _Onglet, debut: int, fin: int, continuer: Callable[[], bool]) -> list[bytes]:
    """Des images qui se suivent. Rien ne bouge : la même resservie. Un mouvement très lent : une image sur deux suffit."""
    rendues, avant = [], 0
    for n in range(debut, fin):
        if not continuer():
            raise _Annule
        bouge = onglet.calculer(f"recap.aller({n * 1000 / IPS:.2f})")
        if not rendues or bouge == 2 or bouge != avant or (bouge == 1 and n % 2 == 0):
            rendues.append(onglet.image())
        else:
            rendues.append(rendues[-1])
        avant = bouge
    return rendues


def filmer(html: str, musique: Path | None, sortie: Path, avancer: Callable[[float], None] = lambda _: None,
           continuer: Callable[[], bool] = lambda: True) -> None:
    programme = _navigateur_ou_erreur()
    brouillon, encodeur, onglets = sortie.with_suffix(".partiel.mp4"), None, []
    # Ailleurs que dans le dossier de données : certains navigateurs n'ont pas le droit d'y lire.
    with tempfile.TemporaryDirectory(prefix="recap-", ignore_cleanup_errors=True) as t:
        page = Path(t) / "page.html"
        page.write_text(html, encoding="utf-8")
        with ThreadPoolExecutor(ONGLETS) as equipe:
            try:
                onglets += [_Onglet(programme, page, Path(t) / f"profil-{n}") for n in range(ONGLETS)]
                for o in onglets:
                    o.calculer(_PRETE)
                rangs = onglets[0].calculer("recap.surMesure()")
                list(equipe.map(lambda o, siens: [o.calculer(f"recap.eprouver({r})", 300) for r in siens], onglets, [rangs[n::ONGLETS] for n in range(ONGLETS)]))
                # Une scène remplacée dans un navigateur l'est dans tous : ils filment le même récap.
                for rang in {r for o in onglets for r in o.calculer("recap.remplacees")}:
                    for o in onglets:
                        o.calculer(f"recap.remplacer({rang})")
                duree = onglets[0].calculer("recap.duree") / 1000
                encodeur = _encodeur(musique, duree, brouillon)
                total, libres = round(duree * IPS), SimpleQueue()
                for o in onglets:
                    libres.put(o)

                def faire(debut: int) -> list[bytes]:
                    o = libres.get()
                    try:
                        return _lot(o, debut, min(debut + IPS, total), continuer)
                    finally:
                        libres.put(o)

                debuts, en_route = iter(range(0, total, IPS)), deque()
                faites = 0
                while True:
                    while len(en_route) < 2 * ONGLETS and (d := next(debuts, None)) is not None:
                        en_route.append(equipe.submit(faire, d))
                    if not en_route:
                        break
                    for image in en_route.popleft().result():
                        encodeur.stdin.write(image)
                        faites += 1
                    avancer(faites / total)
                encodeur.stdin.close()
                if encodeur.wait(120):
                    raise FilmImpossible("La vidéo n'a pas pu être assemblée.")
                brouillon.replace(sortie)
            except TimeoutError as e:
                logging.exception("Film interrompu : le navigateur ne répond plus")
                raise FilmImpossible("Le navigateur ne répond plus. Ferme les programmes dont tu n'as pas besoin, puis réessaie.") from e
            except (OSError, WebSocketException) as e:
                logging.exception("Film interrompu")
                raise FilmImpossible("La vidéo a été interrompue. Vérifie la place libre sur le disque, puis réessaie.") from e
            finally:
                equipe.shutdown(cancel_futures=True)
                if encodeur and encodeur.poll() is None:
                    encodeur.kill()
                    encodeur.wait()
                for o in onglets:
                    o.fermer()
                brouillon.unlink(missing_ok=True)


def _encodeur(musique: Path | None, secondes: float, sortie: Path) -> subprocess.Popen:
    son = (["-stream_loop", "-1", "-i", str(musique), "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "160k",
            "-af", f"volume=0.6,afade=t=in:d=0.5,afade=t=out:st={max(0, secondes - 2.5):.2f}:d=2.5"] if musique else [])
    return subprocess.Popen(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(IPS), "-i", "pipe:0",
         *son, "-t", f"{secondes:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
         "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(sortie)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=systeme.SANS_FENETRE)


def chemin(donnees: Path, id_: int) -> Path:
    return donnees / "films" / f"{id_}.mp4"


def nettoyer(c: sqlite3.Connection, donnees: Path) -> None:
    """Un film dont le visuel a été supprimé montre encore les photos : il part aussi."""
    gardes = {str(x["id"]) for x in c.execute("SELECT id FROM creation WHERE type = ?", (VISUEL,))}
    for p in (donnees / "films").glob("*.mp4"):
        if p.stem not in gardes:
            p.unlink(missing_ok=True)


class Films:
    """Un film à la fois : il occupe déjà l'ordinateur."""

    def __init__(self, chemin_base: Path, donnees: Path):
        self._base, self._donnees = chemin_base, donnees
        self._etats: dict[int, dict] = {}
        self._verrou, self._tour, self._eveil = threading.Lock(), threading.Lock(), systeme.Eveil()
        self._fils: list[threading.Thread] = []
        self._fermeture = False
        with closing(base.connecter(chemin_base)) as c:
            nettoyer(c, donnees)

    def etat(self, id_: int) -> dict:
        en_cours = self._etats.get(id_)
        if en_cours and en_cours["etat"] != "pret":
            return {k: en_cours[k] for k in ("etat", "part", "erreur")}
        p = chemin(self._donnees, id_)
        return {"etat": "pret", "part": 1, "erreur": None, "taille": p.stat().st_size} if p.is_file() else {"etat": "absent", "part": 0, "erreur": None}

    def demarrer(self, id_: int) -> None:
        with self._verrou:
            if self._etats.get(id_, {}).get("etat") == "en_cours":
                return
            self._etats[id_] = {"etat": "en_cours", "part": 0, "erreur": None, "continuer": True}
        self._fils = [f for f in self._fils if f.is_alive()] + [threading.Thread(target=self._faire, args=(id_,), daemon=True)]
        self._fils[-1].start()

    def annuler(self, id_: int) -> None:
        if e := self._etats.get(id_):
            e["continuer"] = False

    def fermer(self) -> None:
        self._fermeture = True
        for f in self._fils:
            f.join(10)

    def attendre(self) -> None:
        for f in self._fils:
            f.join()

    def _faire(self, id_: int) -> None:
        e = self._etats[id_]
        try:
            with self._tour, self._eveil.garder(), closing(base.connecter(self._base)) as c:
                html, _ = visuels.en_page(c, self._donnees, id_, export=True)
                musique = visuels.musique_de(c, id_)
                sortie = chemin(self._donnees, id_)
                sortie.parent.mkdir(exist_ok=True)
                filmer(html, musique and self._morceau(musique), sortie, lambda part: e.__setitem__("part", part),
                       lambda: e["continuer"] and not self._fermeture)
                nettoyer(c, self._donnees)  # supprimé pendant qu'on filmait
            e["etat"] = "pret"
        except _Annule:
            del self._etats[id_]
        except (FilmImpossible, Introuvable) as x:
            e |= {"etat": "echec", "erreur": str(x)}
        except Exception:
            logging.exception("Film %s impossible", id_)
            e |= {"etat": "echec", "erreur": "Une erreur inattendue a interrompu la vidéo. Le détail est dans recap.log."}

    def _morceau(self, id_: str) -> Path | None:
        try:
            return musiques.chemin(self._donnees, id_)
        except Introuvable:
            return None
