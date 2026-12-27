"""L'essai d'une scène sur mesure : l'app la joue avec des personnes dessinées, et dit ce qui ne va pas à l'IA qui l'a écrite."""
import io
import random
import re
import threading
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from websockets.exceptions import WebSocketException

from recap.domaines.visuels import exemples, films, marques, musiques, page
from recap.domaines.visuels.mise_en_scene import mettre_en_scene, temps_de_lecture
from recap.socle import images

MUSIQUE = "app:grande-tablee"
CLAIR = {"fond": "#fff8f6", "texte": "#231917", "accent": "#b02f00", "sur_accent": "#ffffff", "accent_doux": "#ffdbd1", "sur_accent_doux": "#3b0900",
         "accent2": "#6c5d2f", "sur_accent2": "#ffffff"}
COURT = "Quel 1er mai !"
LONG = ("Cette année, 14 personnes ont essayé de t'apprendre à faire un nœud de cabestan, avec une patience admirable et un résultat discutable. "
        "Tu as fini par attacher le bateau avec une écharpe. Il est toujours là, contre toute attente, et l'écharpe aussi.")
TAILLE_MAX = 200_000
ENCRE = 40  # ce qu'un pixel doit changer pour compter, sur 255 : le JPEG en change un peu
ECHELLE = 0.5  # de la taille d'un téléphone : assez pour lire, et quatre fois moins à dessiner
LOURDE = 3  # fois plus lente que sa durée. Large : l'ordinateur fait peut-être autre chose, sans carte graphique
PATIENCE = 60  # secondes : au-delà, l'IA n'attend plus la réponse
_SEUL = threading.Lock()  # un navigateur à la fois


# ---- De quoi essayer ----

def dessiner_photo(n: int) -> dict:
    """Des bonshommes devant un décor, et la place de leurs visages."""
    sort = random.Random(n)
    l, h = [(1200, 1500), (1500, 1100), (1300, 1300)][n % 3]
    im = Image.new("RGB", (l, h), ["#f3c98b", "#9cc4c9", "#c9d8a5", "#e7a79a", "#b8b2d8"][n % 5])
    d = ImageDraw.Draw(im)
    d.ellipse((l * 0.68, h * 0.06, l * 0.68 + 220, h * 0.06 + 220), fill="#fff0c2")
    d.polygon([(0, h), (0, h * 0.55), (l * 0.3, h * 0.35), (l * 0.62, h * 0.6), (l * 0.85, h * 0.45), (l, h * 0.55), (l, h)], fill=["#7a9e7e", "#5b7f95", "#a5744e"][n % 3])
    visages, combien = [], 1 + n % 3
    for i in range(combien):
        r = l * (0.15 if combien == 1 else 0.115)
        x, y = l * (i + 1) / (combien + 1), h * 0.5 + sort.uniform(-0.05, 0.05) * h
        peau, cheveux, habit = sort.choice(["#f1c7a3", "#c98f63", "#8a5a3c"]), sort.choice(["#2b1d16", "#6b3e1f", "#d9a441"]), sort.choice(["#c2463a", "#2f6f7e", "#e0b04a", "#5b4a8a"])
        d.rounded_rectangle((x - r * 1.35, y + r * 1.05, x + r * 1.35, h + 200), r * 0.8, fill=habit)
        d.ellipse((x - r * 1.1, y - r * 1.25, x + r * 1.1, y + r * 0.7), fill=cheveux)
        d.ellipse((x - r * 0.92, y - r * 0.95, x + r * 0.92, y + r * 1.15), fill=peau)
        for cote in (-1, 1):
            d.ellipse((x + cote * r * 0.36 - r * 0.09, y - r * 0.12, x + cote * r * 0.36 + r * 0.09, y + r * 0.1), fill="#231917")
        d.arc((x - r * 0.42, y + r * 0.05, x + r * 0.42, y + r * 0.72), 20, 160, fill="#231917", width=int(r * 0.09))
        visages.append([(x - r) / l, (y - r * 1.1) / h, 2 * r / l, 2.25 * r / h])
    return en_photo(im, visages)


def en_photo(im: Image.Image, visages: list) -> dict:
    return {"src": page.en_ligne(images.en_jpeg(im, 85), "image/jpeg"), "l": im.width, "h": im.height, "visages": visages}


def reglages() -> dict:
    return marques.completer({"reglages": {"mouvement": "present"}})["reglages"]


def en_scene(code: dict, texte: str, vues: list[dict], duree: int, entree: str) -> dict:
    """La scène, et le modèle de l'app qui prend sa place si elle échoue."""
    return {"modele": "sur_mesure", "champs": {"texte": texte}, "images": vues, "duree": duree, "entree": entree, "code": code, "repli": de_l_app("", texte, vues)}


def de_l_app(role: str, texte: str, vues: list[dict]) -> dict:
    connues = {f"e{n}": {"format": "portrait", "personnes": 1} for n in range(len(vues))}
    scene = {"id": "s", "role": role, "texte": texte, "images": list(connues)}
    s = mettre_en_scene([scene, scene], connues, reglages())[0]  # deux : la dernière d'une histoire est toujours un final
    return {"modele": s["modele"], "champs": s["champs"], "images": [vues[int(i[1:])] for i in s["images"]], "duree": s["duree_ms"], "entree": "glisser"}


# ---- Essayer ----

def essayer(texte: str) -> tuple[dict, list[bytes]]:
    """Ce que l'app a remarqué, et une planche d'images par essai."""
    texte = texte.replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(texte) > TAILLE_MAX:
        return _echec("Cette scène est trop longue. Elle ne doit contenir ni image ni bibliothèque."), []
    try:
        fiche, code = exemples.lire_fiche("scene", texte), page.lire_scene(texte, examen=True)
    except ValueError as e:
        return _echec(str(e)), []
    if not films.navigateur():
        return {"essai": "impossible", "que_faire": "Il n'y a pas de navigateur sur cet ordinateur pour jouer la scène. Relis-la avec soin, puis donne-la quand même à "
                "l'utilisateur, en lui disant qu'elle n'a pas été essayée."}, []
    mini, maxi = fiche["photos"]
    vues = [dessiner_photo(n) for n in range(maxi)]
    cas = [(COURT, vues[:mini]), (LONG, vues)]
    donnees_page = {"graine": 7, "export": True, "marque": {"reglages": reglages(), "roles": CLAIR}, "tempo": musiques.tempo(MUSIQUE), "musique": None,
                    "scenes": [en_scene(code, t, v, temps_de_lecture(t), "fondu") for t, v in cas]}
    with _SEUL:
        try:
            with films.jouer(page.monter(donnees_page, "Essai", "fr"), ECHELLE) as onglet:
                if faute := _faute_d_ecriture(onglet, texte):
                    return _echec("Le script ne se lit pas.", [faute]), []
                limite = time.monotonic() + PATIENCE
                rendus = [_regarder(onglet, rang, t, len(v), limite) for rang, (t, v) in enumerate(cas)]
        except TimeoutError:
            return _echec("La scène est trop lourde : elle ne se joue pas en une minute. Dessine moins de choses à chaque image."), []
        except (films.FilmImpossible, OSError, WebSocketException) as e:
            return {"essai": "impossible", "que_faire": f"Le navigateur n'a pas pu jouer la scène ({e}). Réessaie une fois."}, []
    essais = [{"texte": nom, "photos": len(v), "remarques": r["remarques"]} for nom, (_, v), r in zip(("très court", "long"), cas, rendus, strict=True)]
    erreurs = [_situer(texte, s) for s in {(s["message"], s["ligne"]): s for r in rendus for s in r["soucis"]}.values()]
    bien = not erreurs and not any(e["remarques"] for e in essais)
    return {"essai": "bon" if bien else "à corriger", "erreurs": erreurs, "essais": essais, "que_faire": _BIEN if bien else _MAL}, [r["planche"] for r in rendus if r["planche"]]


_IMAGES = "Regarde aussi les images : une planche par essai, de gauche à droite dans le temps. "
_BIEN = _IMAGES + "Si elles te plaisent, donne la scène à l'utilisateur. Sinon, améliore-la et essaie encore."
_MAL = _IMAGES + "Corrige, puis essaie encore. Une remarque peut se tromper : si les images montrent que tout va bien, dis-le à l'utilisateur et donne-lui la scène."


def _echec(raison: str, erreurs: list[dict] | None = None) -> dict:
    return {"essai": "à corriger", "raison": raison, "erreurs": erreurs or [], "que_faire": "Corrige, puis essaie encore."}


def _situer(texte: str, souci: dict) -> dict:
    """La ligne dans le fichier de l'IA, et ce qu'elle y a écrit."""
    lignes = [n for m in re.finditer(r"<script>(.*?)</script\s*>", texte, re.S | re.I) for n in range(texte.count("\n", 0, m.start(1)) + 1, texte.count("\n", 0, m.end(1)) + 2)]
    if not souci["ligne"] or souci["ligne"] > len(lignes):
        return {"message": souci["message"]}
    n = lignes[souci["ligne"] - 1]
    return {"message": souci["message"], "ligne": n, "code": texte.split("\n")[n - 1].strip()[:200]}


def _faute_d_ecriture(onglet, texte: str) -> dict | None:
    """Un script illisible ne démarre pas, et ne peut rien en dire lui-même : c'est le navigateur qui le relit."""
    js = "\n".join(m for m in re.findall(r"<script>(.*?)</script\s*>", texte, re.S | re.I))
    onglet.demander("Runtime.enable")
    r = onglet.demander("Runtime.compileScript", expression=f"((recap) => {{\n{js}\n}})", sourceURL="", persistScript=False)
    if not (faute := r.get("exceptionDetails")):
        return None
    message = faute.get("exception", {}).get("description") or faute["text"]
    return _situer(texte, {"message": message.split("\n")[0], "ligne": faute["lineNumber"]})


def _regarder(onglet, rang: int, texte: str, combien: int, limite: float) -> dict:
    s = onglet.calculer(f"(({{ debut, duree, temps }}) => ({{ debut, duree, temps }}))(scenes[{rang}])")
    if rang in onglet.calculer("recap.remplacees"):
        soucis = onglet.calculer(f"recap.soucis[{rang}] ?? []")
        return {"remarques": [] if soucis else ["La scène n'a pas démarré."], "soucis": soucis, "planche": None}
    fin, largeur = s["duree"] - 350, onglet.calculer("innerWidth")
    # Au milieu et à la fin de chaque phrase, là où elle doit se lire, et à quatre moments bien répartis.
    montres = [max(700, fin * part) for part in (0.15, 0.4, 0.7, 1)]
    instants = sorted({*montres, *(t for p in s["temps"] for t in ((p["debut"] + p["fin"]) / 2, min(fin, p["fin"] - 350)))})
    etats: dict[str, str] = {}
    vues, soucis, montrees, sans_encre, ecoule = set(), [], [], [], 0.0
    for t in instants:
        avant = time.monotonic()
        if not onglet.calculer(f"recap.aller({s['debut'] + t}).then(() => true, () => false)", max(1, limite - avant)):
            return {"remarques": [f"La scène se bloque avant {t / 1000:.1f} s : une boucle ne finit pas, ou un instant demande plus de deux secondes de calcul."],
                    "soucis": onglet.calculer(f"recap.soucis[{rang}] ?? []"), "planche": _coller(montrees)}
        ecoule += time.monotonic() - avant
        image = _image(onglet)
        if t in montres:
            montrees.append(image)
        r = onglet.calculer(f"scenes[{rang}].bac.examiner('regarder')")
        onglet.calculer(f"scenes[{rang}].bac.examiner('encre', false)")
        sans_encre.append(_image(onglet))
        onglet.calculer(f"scenes[{rang}].bac.examiner('encre', true)")
        vues, soucis = vues | set(r["photos"]), r["soucis"]
        for mot, etat in _lire(texte, r["mots"], image, sans_encre[-1], largeur).items():
            etats[mot] = min(etat, etats.get(mot, etat), key=_ETATS.index)
    # Sans photo, le texte est la scène : c'est lui qui doit bouger.
    remarques = [*_sur_le_texte(texte, etats), *_sur_les_photos(vues, combien), *_sur_le_mouvement(sans_encre if combien else montrees)]
    if ecoule * 1000 > LOURDE * s["duree"]:
        remarques.append("La scène est très lourde : elle risque de saccader. Dessine moins de choses à chaque image.")
    return {"remarques": remarques, "soucis": soucis, "planche": _coller(montrees)}


def _image(onglet) -> Image.Image:
    return Image.open(io.BytesIO(onglet.image())).convert("RGB")


def _coller(vues: list[Image.Image]) -> bytes | None:
    if not vues:
        return None
    planche = Image.new("RGB", (len(vues) * 310 - 10, 533), "white")
    for n, v in enumerate(vues):
        planche.paste(v.resize((300, 533)), (n * 310, 0))
    return images.en_jpeg(planche, 80)


# ---- Ce qui ne va pas ----

_ETATS = ["lisible", "petit", "pale", "coupe", "cache", "absent"]  # du meilleur au pire : un mot garde son meilleur moment
_DIT = {
    "petit": "Trop petit pour un téléphone : {}. Donne plus de place au texte.",
    "pale": "Trop pâle sur ce qu'il y a derrière : {}. Change de couleur, ou mets un fond sous le texte.",
    "coupe": "Coupé par le bord de l'écran ou de sa zone : {}.",
    "cache": "Présent, mais jamais visible : {}. Quelque chose le couvre, il est transparent, ou il disparaît trop tôt.",
    "absent": "Jamais écrit : {}. Si la scène le dessine sur une toile, vérifie sur les images qu'il se lit en entier.",
}


def _plier(mot: str) -> str:
    return "".join(x for x in mot.casefold() if x.isalnum())


def _lire(texte: str, mots: list[dict], avec: Image.Image, sans: Image.Image, largeur: int) -> dict[str, str]:
    """L'état de chaque mot du texte à cet instant. La scène peut l'avoir écrit lettre par lettre."""
    a, b = np.asarray(avec, dtype=np.int16), np.asarray(sans, dtype=np.int16)
    suite, siens = "", []
    for m in mots:
        plie = _plier(m["texte"])
        suite += plie
        siens += [_etat(m, a, b, largeur)] * len(plie)
    rendus = {}
    for mot in {_plier(x) for x in texte.split()} - {""}:
        places = [m.start() for m in re.finditer(f"(?={re.escape(mot)})", suite)]
        rendus[mot] = min((max(siens[p:p + len(mot)], key=_ETATS.index) for p in places), key=_ETATS.index, default="absent")
    return rendus


def _etat(m: dict, avec: np.ndarray, sans: np.ndarray, largeur: int) -> str:
    echelle = avec.shape[1] / largeur  # mesurée : selon les navigateurs, l'image n'a pas toujours la taille demandée
    x0, y0, x1, y1 = (max(0, round(v * echelle)) for v in (m["x"], m["y"], m["x"] + m["l"], m["y"] + m["h"]))
    a, b = avec[y0:y1, x0:x1], sans[y0:y1, x0:x1]
    change = np.abs(a - b).max(axis=2) > ENCRE if a.size else np.zeros((0, 0), dtype=bool)
    if not a.size or change.mean() < 0.01:
        # Rien ne change quand on efface l'encre. Un peu : elle est là, presque de la couleur du fond.
        return "pale" if a.size and (np.abs(a - b).max(axis=2) > ENCRE / 3).mean() > 0.03 else "cache" if m["entier"] or not a.size else "coupe"
    if not m["entier"]:
        return "coupe"
    clair, fonce = _clarte(a[change]), _clarte(b[change])
    contraste = (np.maximum(clair, fonce) + 0.05) / (np.minimum(clair, fonce) + 0.05)
    if np.percentile(contraste, 75) < 2.5:
        return "pale"
    return "petit" if m["h"] / 1.2 < largeur * 0.028 else "lisible"


def _clarte(pixels: np.ndarray) -> np.ndarray:
    x = pixels / 255
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])


def _sur_le_texte(texte: str, etats: dict[str, str]) -> list[str]:
    dits = []
    for etat, phrase in _DIT.items():
        if siens := [m for m in texte.split() if etats.get(_plier(m)) == etat]:
            dits.append(phrase.format("« " + " ".join(siens[:12]) + (" …" if len(siens) > 12 else "") + " »"))
    return dits


def _sur_les_photos(vues: set[int], combien: int) -> list[str]:
    if manquent := [str(n) for n in range(1, combien + 1) if n not in vues]:
        return [f"Pas vue, sur {combien} : photo {', '.join(manquent)}. Chaque photo reçue doit apparaître."]
    return []


def _sur_le_mouvement(vues: list[Image.Image]) -> list[str]:
    petites = [np.asarray(v.resize((108, 192)), dtype=np.int16) for v in vues]
    if len(petites) > 1 and all((np.abs(a - b).max(axis=2) > 12).mean() < 0.002 for a, b in zip(petites, petites[1:], strict=False)):
        return ["Rien ne bouge, à part le texte."]
    return []
