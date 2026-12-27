"""L'essai d'une scène par l'IA qui l'écrit : ses erreurs à la bonne ligne, et ce qui ne va pas."""
import base64
import json

import pytest
from test_connexions import relier

from recap.domaines.visuels import essai, exemples, films

FICHE = "<!--\nEssai\nUne phrase.\nTechnique : rien\nPhotos : 1\n-->\n"
SCENE = """<div data-photo="1"></div>
<div data-texte data-taille="9"></div>
<style>
  .photo { position: absolute; inset: 0 0 26%; }
  .photo img { animation: approcher 12s linear both; }
  @keyframes approcher { to { transform: scale(1.2); } }
  [data-texte] { position: absolute; inset: 78% 7% 5%; }
  /*ICI*/
</style>
"""


@pytest.fixture
def jouer():
    if not films.navigateur():
        pytest.skip("Il faut un navigateur.")

    def faire(style: str = "", script: str = "", reste: str = ""):
        bilan, planches = essai.essayer(FICHE + SCENE.replace("/*ICI*/", style) + reste + (f"<script>\n{script}\n</script>" if script else ""))
        if bilan["essai"] == "impossible":
            pytest.skip(bilan["que_faire"])
        return bilan, planches
    return faire


def test_une_bonne_scene(jouer):
    bilan, planches = jouer("[data-texte] span { background: linear-gradient(#a00, #00a); -webkit-background-clip: text; color: transparent; }")
    assert bilan["essai"] == "bon" and bilan["erreurs"] == [] and [e["remarques"] for e in bilan["essais"]] == [[], []]
    assert len(planches) == 2 and all(p[:2] == b"\xff\xd8" for p in planches)


@pytest.mark.parametrize(("script", "message", "code"), [
    ("const a = 1;\nconst b = ;", "SyntaxError", "const b = ;"),
    ("let a = 0;\nwhile (a < 3) a++;\nrecap.photos[3].image;", "TypeError", "recap.photos[3].image;"),
    ("requestAnimationFrame(function f(t) {\n  if (t > 1000) rien.du.tout();\n  requestAnimationFrame(f);\n});", "rien is not defined", "if (t > 1000) rien.du.tout();"),
    ("const f = () => {\n  while (true) {}\n};\nsetTimeout(f, 900);", "boucle", "while (true) {}")], ids=["illisible", "au démarrage", "en route", "sans fin"])
def test_une_erreur_a_sa_ligne(jouer, script, message, code):
    [e] = jouer(script=script)[0]["erreurs"]
    avant = FICHE + SCENE + "<script>\n"
    assert message in e["message"] and e["code"] == code
    assert e["ligne"] == avant.count("\n") + 1 + [x.strip() for x in script.split("\n")].index(code)


@pytest.mark.parametrize(("style", "reste", "remarque"), [
    ("", "<div style='position:absolute;inset:70% 0 0;background:#333'></div>", "jamais visible : « Quel 1er mai »"),
    ("[data-texte] { color: #ffd0c4; }", "", "Trop pâle"),
    ("[data-texte] { left: 60%; right: -40%; }", "", "Coupé"),
    ("[data-texte] { font-size: 10px !important; }", "", "Trop petit"),
    ("[data-texte] { display: none; }", "", "jamais visible"),
    (".photo { opacity: 0; }", "", "Pas vue, sur 1 : photo 1"),
    (".photo img { animation: none; }", "", "Rien ne bouge")], ids=["couvert", "pâle", "coupé", "petit", "absent", "sans photo", "figée"])
def test_ce_qui_ne_va_pas(jouer, style, reste, remarque):
    bilan, _ = jouer(style, reste=reste)
    assert bilan["essai"] == "à corriger" and any(remarque in r for r in bilan["essais"][0]["remarques"]), bilan


@pytest.mark.parametrize("exemple", exemples.lister(), ids=lambda e: e["id"])
def test_aucune_fausse_alerte_sur_les_exemples(jouer, monkeypatch, exemple):
    monkeypatch.setattr(essai, "LOURDE", 1000)  # d'autres tests occupent l'ordinateur en même temps
    monkeypatch.setattr(essai, "PATIENCE", 300)
    bilan, _ = essai.essayer(exemple["code"])
    assert bilan["essai"] == "bon", bilan


def test_par_mcp(client, monkeypatch):
    ia, *_ = relier(client)
    monkeypatch.setattr(films, "navigateur", lambda: None)
    [r] = ia.contenus("essayer_scene", scene=FICHE + SCENE)
    assert json.loads(r["text"])["essai"] == "impossible" and "n'a pas été essayée" in r["text"]
    assert "Technique" in ia("essayer_scene", scene="<p>Sans fiche</p>")["raison"]
    assert "balises" in ia("essayer_scene", scene=FICHE + "<script src='http://x'></script>")["raison"]
    assert "trop longue" in ia("essayer_scene", scene=FICHE + "x" * essai.TAILLE_MAX)["raison"]
    monkeypatch.setattr(essai, "essayer", lambda _: ({"essai": "bon"}, [b"image"]))
    _, image = ia.contenus("essayer_scene", scene="x")
    assert image["mimeType"] == "image/jpeg" and base64.b64decode(image["data"]) == b"image"


def test_l_examen_ne_part_pas_dans_un_recap():
    from recap.domaines.visuels import page
    assert "dessinees" in page.lire_scene(SCENE, examen=True)["script"] and "dessinees" not in page.lire_scene(SCENE)["script"]
