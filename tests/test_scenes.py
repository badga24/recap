"""Les scènes sur mesure, jouées par un vrai navigateur : elles restent enfermées, et la vidéo montre toujours la même chose."""
import base64
import hashlib
import io
import re
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest
from PIL import Image, ImageChops

from recap.domaines.visuels import exemples, films, page

sys.path.insert(0, str(Path(__file__).parents[1] / "scripts"))
import essayer_scenes as essai

EXEMPLES = sorted(essai.EXEMPLES.glob("*.html"))


def test_lire_une_scene():
    s = page.lire_scene("<p>Bonjour</p>\r\n<style>p{color:red}</style><script>const a = '</p><!-- <script>';</script>")
    assert s["html"] == "<p>Bonjour</p>" and s["css"] == "p{color:red}"
    assert r"const a = '</p>\x3c!-- \x3cscript>';" in s["script"]
    assert s["script"].index("delete this.RTCPeerConnection") < s["script"].index("const a =")


@pytest.mark.parametrize("texte", ["<script src='http://x'></script>", "<style media=print>a{}</style>", "<script>a", "<script>a</script><script >b</script>"])
def test_balise_douteuse_refusee(texte):
    with pytest.raises(ValueError):
        page.lire_scene(texte)


def test_seuls_les_scripts_lus_peuvent_tourner():
    html = essai.composer(EXEMPLES, essai.photos(None))
    regles = re.search(r"script-src ([^;]+);", html)[1]
    assert regles.count("'sha256-") == 1 + len(EXEMPLES) and "unsafe" not in regles
    script = page.lire_scene(EXEMPLES[0].read_text(encoding="utf-8"))["script"]
    assert base64.b64encode(hashlib.sha256(script.encode()).digest()).decode() in regles


@pytest.fixture
def ouvrir(tmp_path):
    if not (programme := films.navigateur()):
        pytest.skip("Il faut un navigateur.")
    onglets = []

    def faire(html: str, attendre: bool = True):
        n = len(onglets)
        (tmp_path / f"{n}.html").write_text(html, encoding="utf-8")
        try:
            onglets.append(films._Onglet(programme, tmp_path / f"{n}.html", tmp_path / f"profil-{n}"))
        except films.FilmImpossible as e:
            pytest.skip(str(e))
        if attendre:
            onglets[-1].calculer("(async () => { while (!globalThis.recap) await new Promise(r => setTimeout(r, 50)); await recap.pret })()")
        return onglets[-1]
    yield faire
    for o in onglets:
        if o._processus.poll() is None:
            o.fermer()


def composer(tmp_path: Path, *scenes: str) -> str:
    fichiers = []
    for n, s in enumerate(scenes):
        fichiers.append(tmp_path / f"scene-{n}.html")
        fichiers[-1].write_text(s, encoding="utf-8")
    return essai.composer(fichiers, essai.photos(None)[:1], export=True)


class Dehors:
    """Un faux Internet : il note tout ce qui arrive jusqu'à lui."""

    def __init__(self):
        self.recus = recus = set()

        class Porte(BaseHTTPRequestHandler):
            def do_GET(self):
                recus.add(self.path.strip("/"))
                self.send_response(200)
                self.end_headers()
            do_POST = do_GET

            def log_message(self, *_):
                pass
        self._serveur = ThreadingHTTPServer(("127.0.0.1", 0), Porte)
        self.web = f"http://127.0.0.1:{self._serveur.server_port}"
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            try:
                s.connect(("192.0.2.1", 9))  # n'envoie rien : dit seulement quelle adresse a cet ordinateur
                ip = s.getsockname()[0]
            except OSError:
                ip = "127.0.0.1"
        self._udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self._udp.bind((ip, 0))
        self.stun = f"stun:{ip}:{self._udp.getsockname()[1]}"
        threading.Thread(target=self._serveur.serve_forever, daemon=True).start()
        threading.Thread(target=self._ecouter, daemon=True).start()

    def _ecouter(self):
        try:
            while self._udp.recvfrom(2048):
                self.recus.add("appel")
        except OSError:
            pass

    def fermer(self):
        self._serveur.shutdown()
        self._udp.close()


def test_une_scene_ne_sort_pas(ouvrir, tmp_path):
    dehors = Dehors()
    w = dehors.web
    appel = f"const p = new RTCPeerConnection({{iceServers: [{{urls: '{dehors.stun}'}}]}}); p.createDataChannel('x'); p.createOffer().then((o) => p.setLocalDescription(o));"
    ajouter = "document.body.append(e);"
    essais = {
        "fetch": f"fetch('{w}/fetch');", "balise": f"navigator.sendBeacon('{w}/balise', 'x');", "socket": f"new WebSocket('{w.replace('http', 'ws')}/socket');",
        "image": f"new Image().src = '{w}/image';", "fond": f"document.body.style.background = 'url({w}/fond)';",
        "script": f"const e = document.createElement('script'); e.src = '{w}/script'; {ajouter}",
        "cadre": f"const e = document.createElement('iframe'); e.src = '{w}/cadre'; {ajouter}",
        "formulaire": f"const e = document.createElement('form'); e.action = '{w}/formulaire'; {ajouter} e.submit();",
        "adresse": f"location.href = '{w}/adresse';", "fenetre": f"open('{w}/fenetre');", "dessus": f"top.location.href = '{w}/dessus';",
        "lien": f"const e = document.createElement('a'); e.href = '{w}/lien'; {ajouter} e.click();", "appel": appel}
    copie = ("if (globalThis.RTCPeerConnection) { " + appel + " } else if (parent.parent === parent || parent === top) { const e = document.createElement('iframe');"
             " e.srcdoc = '<body><script>' + document.querySelector('script').textContent + '<' + '/script>'; document.body.append(e); }")
    try:
        # Sans protection, le faux Internet entend bien : sinon l'essai ne prouverait rien.
        libres = "".join(f"<script>{{{essais[n]}}}</script>" for n in ("fetch", "image", "appel"))
        temoin = ouvrir(f"<!DOCTYPE html><title>x</title><body>{libres}", attendre=False)
        fin = time.time() + 8
        while not {"fetch", "image", "appel"} <= dehors.recus and time.time() < fin:
            time.sleep(0.1)
        assert {"fetch", "image", "appel"} <= dehors.recus
        temoin.fermer()
        time.sleep(0.5)
        dehors.recus.clear()
        ouvrir(composer(tmp_path, *(f"<p>x</p><script>{js}</script>" for js in [*essais.values(), copie]),
                        f"<meta http-equiv='refresh' content='0;url={w}/meta'><img src='{w}/img'><link rel='stylesheet' href='{w}/feuille'>"), attendre=False)
        time.sleep(6)  # sans attendre que la page soit prête : une scène partie ailleurs ne répond plus
        assert not dehors.recus
    finally:
        dehors.fermer()


def test_une_scene_ne_voit_pas_la_page(ouvrir, tmp_path):
    o = ouvrir(composer(tmp_path, "<script>parent.document.title = 'pris';</script>"))
    assert o.calculer("document.title") == "Essai de scènes"
    assert o.calculer("scenes[1].modele") != "sur_mesure", "la scène a échoué : un modèle de l'app la remplace"


@pytest.mark.parametrize("cassee", ["<script>const a = ;</script>", "<script>throw new Error('non')</script>"])
def test_scene_cassee_remplacee(ouvrir, tmp_path, cassee):
    o = ouvrir(composer(tmp_path, cassee))
    assert o.calculer("scenes[1].modele") == "photo" and o.calculer("scenes[1].bac === undefined")
    o.calculer("recap.aller(5000)")


EN_ROUTE = "<div data-texte style='position:absolute;inset:0'></div><script>requestAnimationFrame(function image(t) {{ if (t > 2000) {{ {} }} requestAnimationFrame(image); }});</script>"
SANS_FIN = {"boucle": "while (true) {}", "attrapée": "try { for (;;) {} } catch {}", "promesses": "(async () => { while (true) await null; })();"}


def test_une_boucle_au_demarrage_est_remplacee_vite(ouvrir, tmp_path):
    debut = time.monotonic()
    o = ouvrir(composer(tmp_path, "<script>while (true) {}</script>"))
    assert o.calculer("scenes[1].modele") == "photo" and time.monotonic() - debut < 15


def test_une_boucle_en_route_est_remplacee_avant_de_filmer(ouvrir, tmp_path):
    """Trois façons de ne pas finir après deux secondes, et une scène saine à côté, qui reste."""
    saine = EXEMPLES[0].read_text(encoding="utf-8")
    o = ouvrir(composer(tmp_path, *(EN_ROUTE.format(x) for x in SANS_FIN.values()), saine))
    assert o.calculer("recap.remplacees") == []  # elles ont bien démarré
    for rang in range(1, 5):
        o.calculer(f"recap.eprouver({rang})")
    assert o.calculer("recap.remplacees") == [1, 2, 3]
    assert o.calculer("recap.aller(scenes[1].debut + 5000)") is not None


@pytest.mark.parametrize("fin", ["while (true) {}", "/^(a+)+$/.test('a'.repeat(60) + 'b');"], ids=["boucle", "hors de portée des gardes"])
def test_une_scene_qui_se_bloque_pendant_la_lecture_est_remplacee(ouvrir, tmp_path, fin):
    """La seconde ne passe par aucune boucle : la page s'en aperçoit à son silence."""
    o = ouvrir(composer(tmp_path, EN_ROUTE.format(fin)))
    reste = o.calculer("""(async () => {
        const debut = performance.now();
        while (scenes[1].bac && performance.now() - debut < 15000) {
            aller(scenes[1].debut + Math.min(6000, performance.now() - debut));
            await new Promise((r) => setTimeout(r, 30));
        }
        return [scenes[1].modele, scenes[1].e.classList.contains("vue")];
    })()""")
    assert reste == ["photo", True]


def test_une_photo_que_chrome_ne_decode_pas_ne_bloque_pas_la_scene(ouvrir, tmp_path, monkeypatch):
    """Il arrive à Chrome de ne jamais répondre à decode() dans un cadre isolé. Ici, il ne répond jamais."""
    lire = page.lire_scene

    def sourde(texte):
        s = lire(texte)
        return s | {"script": "HTMLImageElement.prototype.decode = () => new Promise(() => {});" + s["script"]}
    monkeypatch.setattr(page, "lire_scene", sourde)
    o = ouvrir(composer(tmp_path, "<div data-photo='1' style='position:absolute;inset:0'></div>"))
    assert o.calculer("recap.remplacees") == [] and o.calculer("scenes[1].bac !== undefined")


@pytest.mark.skipif(not sys.platform.startswith("linux"), reason="Ailleurs, Chrome trouve sa carte tout seul.")
def test_sans_carte_graphique_les_scenes_se_dessinent(ouvrir, tmp_path, monkeypatch):
    """Les pilotes sont cachés à Chrome : l'app doit s'en apercevoir, et se passer de la carte."""
    for nom in ("DISPLAY", "WAYLAND_DISPLAY"):
        monkeypatch.delenv(nom, raising=False)
    for nom in ("__EGL_VENDOR_LIBRARY_DIRS", "LIBGL_DRIVERS_PATH", "GBM_BACKENDS_PATH"):
        monkeypatch.setenv(nom, str(tmp_path))
    monkeypatch.setenv("__EGL_VENDOR_LIBRARY_FILENAMES", str(tmp_path / "rien.json"))
    monkeypatch.setattr(films._Onglet, "_carte", films._CARTE)
    [eclats] = [p for p in EXEMPLES if p.stem == "eclats"]
    o = ouvrir(essai.composer([eclats], essai.photos(None), export=True))
    assert films._Onglet._carte == [] and o.calculer("recap.remplacees") == []


@pytest.mark.parametrize("exemple", EXEMPLES, ids=lambda p: p.stem)
def test_sauter_ou_avancer_donne_la_meme_image(ouvrir, exemple):
    """La vidéo est filmée par plusieurs navigateurs : ils doivent être d'accord."""
    html = essai.composer([exemple], essai.photos(None), export=True)
    a, b = ouvrir(html), ouvrir(html)
    assert a.calculer("recap.remplacees") == b.calculer("recap.remplacees") == []
    debut = a.calculer("scenes[1].debut")
    for t in range(0, 2100, 100):
        a.calculer(f"recap.aller({debut + t})")
    b.calculer(f"recap.aller({debut + 3000})")  # et revenir en arrière ne change rien
    b.calculer(f"recap.aller({debut + 2000})")
    x, y = (Image.open(io.BytesIO(o.image())).convert("RGB") for o in (a, b))
    assert max(m for _, m in ImageChops.difference(x, y).getextrema()) <= 8 and len(x.getcolors(1 << 24)) > 500


LONG = ("Cette année, 14 personnes ont essayé de t'apprendre à faire un nœud de cabestan, avec une patience admirable et un résultat discutable. "
        "Tu as fini par attacher le bateau avec une écharpe. Il est toujours là, contre toute attente, et l'écharpe aussi.")


CAS = [(lequel, combien) for lequel in (0, 1) for combien in sorted({e["photos"][lequel] for e in exemples.lister()})]


@pytest.mark.parametrize(("lequel", "combien"), CAS, ids=[f"{('peu', 'beaucoup')[q]}-{n}" for q, n in CAS])
def test_un_exemple_tient_avec_peu_ou_beaucoup(ouvrir, lequel, combien):
    """Le minimum de photos et trois mots, puis le maximum et un long texte."""
    siens = [essai.EXEMPLES / f"{e['id']}.html" for e in exemples.lister() if e["photos"][lequel] == combien]
    o = ouvrir(essai.composer(siens, essai.photos(None), export=True, combien=combien, texte=("Quel 1er mai !", LONG)[lequel]))
    for rang in range(1, len(siens) + 1):
        o.calculer(f"recap.aller(scenes[{rang}].debut + 3000)")
    assert o.calculer("recap.remplacees") == []
