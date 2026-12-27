"""Assemble la page d'un récap, sans IA : un seul fichier HTML, qui ne charge rien depuis Internet."""
import base64
import hashlib
import html
import io
import json
import re
import sqlite3
import tempfile
from functools import lru_cache
from pathlib import Path

from recap.communs.erreurs import Introuvable
from recap.communs.extraits import chemin_image
from recap.communs.masque import montrer
from recap.domaines.visuels import boucles, musiques
from recap.domaines.visuels.mise_en_scene import MODELES, mettre_en_scene
from recap.socle import images
from recap.socle.chemins import ressource
from recap.socle.ffmpeg import ffmpeg
from recap.socle.langues import FRANCAIS, dire

COTE_PHOTO, COTE_PETITE = 1500, 900
COTE_FILM = 2400  # la caméra s'approche : il faut de la matière, et un film n'a pas à rester léger
EXTRAIT_VIDEO_S = 8
_POLICES = {"empattements": "fraunces", "simple": "figtree", "arrondie": "nunito", "manuscrite": "caveat", "machine": "courier-prime"}


@lru_cache(maxsize=32)
def _police(nom: str) -> str:
    regles = []
    etendue = {"latin": "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
               "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0"}
    for sorte, plage in etendue.items():
        contenu = base64.b64encode(ressource(f"lecteur/polices/{nom}-{sorte}-wght-normal.woff2").read_bytes()).decode()
        regles.append(f"@font-face{{font-family:'{nom}';font-weight:100 900;font-display:block;unicode-range:{plage};"
                      f"src:url(data:font/woff2;base64,{contenu}) format('woff2')}}")
    return "".join(regles)


def infos(c: sqlite3.Connection, donnees: Path, extraits: list[int]) -> dict[str, dict]:
    """Le format et le nombre de personnes de chaque image encore là. Une image supprimée n'y figure pas."""
    rendus = {}
    for x in extraits:
        try:
            l, h = images.dimensions(chemin_image(c, donnees, x))
        except (Introuvable, OSError):
            continue
        video = c.execute("SELECT f.mime_type LIKE 'video/%' FROM extrait e JOIN fichier f ON f.id = e.fichier_id WHERE e.id = ?", (x,)).fetchone()[0]
        rendus[f"e{x}"] = {"format": "video" if video else "carre" if 0.9 < l / h < 1.1 else "paysage" if l > h else "portrait",
                           "personnes": len(_visages(c, x))}
    return rendus


def _visages(c: sqlite3.Connection, extrait: int) -> list[list[float]]:
    return [[round(n, 4) for n in v] for v in c.execute(
        """SELECT a.x, a.y, a.largeur, a.hauteur FROM apparition a LEFT JOIN grappe g ON g.id = a.grappe_id
           WHERE a.extrait_id = ? AND a.x IS NOT NULL AND (IFNULL(g.ignoree, 0) = 0 OR a.personne_id IS NOT NULL)""", (extrait,))]


def photo(c: sqlite3.Connection, donnees: Path, nom: str, cote: int, animee: bool = False) -> dict:
    """Une copie réduite et sans métadonnées, avec la place des visages pour bien la recadrer."""
    extrait = int(nom[1:])
    im = images.lire(chemin_image(c, donnees, extrait), cote)
    fixe = en_ligne(images.en_jpeg(im, 82), "image/jpeg")
    vue = {"src": fixe, "l": im.width, "h": im.height, "visages": _visages(c, extrait)}
    if animee and (extrait_video := _extrait_video(c, donnees, extrait)):
        vue |= {"src": en_ligne(extrait_video, "video/mp4"), "affiche": fixe, "video": True}
    return vue


def _extrait_video(c: sqlite3.Connection, donnees: Path, extrait: int) -> bytes | None:
    v = c.execute("""SELECT f.chemin, f.mime_type, e.debut_ms, f.duree_ms FROM extrait e JOIN fichier f ON f.id = e.fichier_id
                     WHERE e.id = ? AND f.mime_type LIKE 'video/%'""", (extrait,)).fetchone()
    if not v:
        return None
    depart = max(0, (v["debut_ms"] or 0) - 1500)
    if v["duree_ms"]:
        depart = min(depart, max(0, v["duree_ms"] - EXTRAIT_VIDEO_S * 1000))
    with tempfile.TemporaryDirectory(dir=donnees) as t:
        sortie = Path(t) / "extrait.mp4"
        r = ffmpeg(
            "-ss", f"{depart / 1000:.3f}", "-i", str(donnees / v["chemin"]), "-t", str(EXTRAIT_VIDEO_S), "-an", "-map_metadata", "-1",
            "-vf", "scale='min(1080,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(sortie), delai=300)
        return sortie.read_bytes() if r.returncode == 0 and sortie.is_file() else None


def en_ligne(contenu: bytes, type_: str) -> str:
    return f"data:{type_};base64,{base64.b64encode(contenu).decode()}"


def assembler(c: sqlite3.Connection, donnees: Path, visuel: dict, noms: dict[int, str], pour: str, sous_titre: str,
              langue: str = FRANCAIS, export: bool = False) -> str:
    """visuel : le contenu d'une création, avec des variables à la place des noms."""
    marque, siennes = visuel["marque"], visuel.get("sur_mesure", {})
    presentes = infos(c, donnees, sorted({int(i[1:]) for s in visuel["scenes"] for i in s["images"]}))
    scenes = [_reparer(s, presentes, marque["reglages"], siennes) for s in visuel["scenes"]]
    ouverture = {"modele": "ouverture", "champs": {"titre": visuel["titre"], "pour": pour, "sousTitre": sous_titre}, "images": [],
                 "duree_ms": {"lent": 4500, "rapide": 3000}.get(marque["reglages"]["rythme"], 3600), "entree": "fondu"}
    donnees_page = {
        "graine": int(hashlib.sha256(visuel["titre"].encode()).hexdigest()[:8], 16), "export": export,
        "marque": _allure(marque),
        "tempo": musiques.tempo(visuel.get("musique")),
        "musique": None if export or not visuel.get("musique") else _musique(donnees, visuel["musique"]),
        "scenes": [{"modele": s["modele"], "duree": s["duree_ms"], "entree": s["entree"], "dessin": s.get("dessin"),
                    "champs": _champs(s, noms) | ({"pour": pour} if s["modele"] == "diplome" else {}),
                    **(_sur_mesure(s, siennes[s["modele"]]["code"], marque["reglages"], noms) if s["modele"] in siennes else {}),
                    "images": [photo(c, donnees, i, COTE_PETITE if len(s["images"]) > 2 else COTE_FILM if export else COTE_PHOTO, s["modele"] == "extrait_video") for i in s["images"]]}
                   for s in [ouverture, *scenes]]}
    return monter(donnees_page, montrer(visuel["titre"], noms), langue)


def _champs(s: dict, noms: dict[int, str]) -> dict[str, str]:
    return {n: _espacer(montrer(v, noms)) for n, v in s["champs"].items()}


def _sur_mesure(s: dict, code: str, reglages: dict, noms: dict[int, str]) -> dict:
    """Ce qui change pour une scène écrite par une IA : son code, et le modèle de l'app qui prend sa place, avec les mêmes photos, si elle échoue."""
    texte = {"id": s["id"], "role": "", "texte": s["champs"]["texte"], "images": s["images"]}
    formats = dict.fromkeys(s["images"], {"format": "portrait"})  # d'une vidéo, elle n'a que l'image fixe
    repli = mettre_en_scene([texte, texte], formats, reglages)[0]  # deux : la dernière d'une histoire est toujours un final
    return {"modele": "sur_mesure", "code": lire_scene(code), "repli": {"modele": repli["modele"], "champs": _champs(repli, noms)}}


def _allure(marque: dict) -> dict:
    """Ce que le lecteur sait de la marque. Un visuel d'avant les motifs n'en a pas : il garde les formes de l'app."""
    return {"reglages": marque["reglages"], "roles": marque["roles"], "motifs": marque.get("motifs", [])}


def _espacer(texte: str) -> str:
    """Un « : » ou un « ? » ne doit pas se retrouver seul en début de ligne."""
    return re.sub(r" (?=[:;!?»%€])|(?<=«) ", "\u00a0", texte)


def _musique(donnees: Path, nom: str) -> str | None:
    try:
        return en_ligne(musiques.chemin(donnees, nom).read_bytes(), "audio/mp4")
    except Introuvable:
        return None


def _reparer(s: dict, presentes: dict, reglages: dict, siennes: dict) -> dict:
    """Si une photo a été supprimée depuis, la scène se contente de ce qui reste."""
    restantes = [i for i in s["images"] if i in presentes]
    mini = siennes[s["modele"]]["photos"][0] if s["modele"] in siennes else MODELES[s["modele"]][0]
    if len(restantes) == len(s["images"]) or len(restantes) >= mini:
        return {**s, "images": restantes}
    texte = " ".join(v for n, v in s["champs"].items() if n != "nombre")
    [autre] = mettre_en_scene([{"id": s["id"], "role": "", "texte": texte, "images": restantes}], presentes, reglages)
    return {**autre, "duree_ms": s["duree_ms"]}


STYLES = ("titres", "photos", "formes", "mouvement")


def exemple(marque: dict, style: str, lance: bool = False, langue: str = FRANCAIS) -> str:
    """De quoi voir un style de la marque : une image fixe, ou deux scènes à jouer pour le mouvement."""
    ouverture = ("ouverture", {"titre": dire("Le gardien des clés", langue), "pour": "Karim", "sousTitre": dire("Notre année", langue)}, [], None)
    chiffre = {"nombre": "9", "texte": dire("9 photos à côté de Léa, 9 sourires.", langue)}
    dessinee = [_paysage_dessine(marque["roles"])] if style in ("photos", "formes") else []
    scenes = {
        "titres": [ouverture],
        "photos": [("photo", {"texte": dire("On t'avait confié les clés. On les a retrouvées dans le frigo.", langue)}, dessinee, "fond")],
        "formes": [("chiffre", chiffre, dessinee, "accent_doux")],
        "mouvement": [ouverture, ("chiffre", chiffre, [], None)]}[style]
    entrees = {"aucun": "fondu", "discret": "poser", "present": "glisser", "spectaculaire": "eclat"}
    return monter({"graine": 7, "export": False, "fige": style != "mouvement", "lance": lance, "musique": None, "marque": _allure(marque), "scenes": [
        {"modele": m, "champs": champs, "images": vues, "fond": fond, "duree": 4000 if len(scenes) == 1 else 2800, "entree": entrees[marque["reglages"]["mouvement"]], "dessin": None}
        for m, champs, vues, fond in scenes]}, dire("Exemple", langue), langue)


def _paysage_dessine(roles: dict) -> dict:
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (900, 1100), roles["accent_doux"])
    d = ImageDraw.Draw(im)
    d.ellipse((560, 140, 760, 340), fill=roles["accent2"])
    d.polygon([(0, 760), (300, 420), (560, 760)], fill=roles["accent"])
    d.polygon([(340, 760), (640, 500), (900, 760)], fill=roles["sur_accent_doux"])
    d.rectangle((0, 760, 900, 1100), fill=roles["texte"])
    sortie = io.BytesIO()
    im.save(sortie, "JPEG", quality=85)
    return {"src": en_ligne(sortie.getvalue(), "image/jpeg"), "l": 900, "h": 1100, "visages": []}


_MOTS = {"pause": "Pause", "reprendre": "Reprendre", "decerne": "Décerné à"}  # ceux qu'écrit page.js


def _script(nom: str) -> str:
    return ressource(f"lecteur/{nom}").read_text(encoding="utf-8").replace("/*COMMUNS*/", ressource("lecteur/communs.js").read_text(encoding="utf-8"), 1)


def _empreinte(script: str) -> str:
    return "sha256-" + base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()


_BALISE = re.compile(r"<(style|script)>(.*?)</\1\s*>", re.S | re.I)


def lire_scene(texte: str, examen: bool = False) -> dict[str, str]:
    """Une scène sur mesure : du HTML, une balise style, une balise script. Le script est enfermé avec le bac à sable, dans un seul bloc.
    « examen » : pour l'essayer, avec de quoi voir ce qu'elle montre."""
    texte = texte.replace("\r\n", "\n").replace("\r", "\n").replace("\0", "")
    trouves: dict[str, list[str]] = {"style": [], "script": []}
    for balise, contenu in _BALISE.findall(texte):
        trouves[balise.lower()].append(contenu)
    reste = _BALISE.sub("", texte)
    if re.search(r"<\s*/?\s*(script|style)\b", reste, re.I):
        raise ValueError("une scène a des balises « style » et « script » simples, sans attribut et bien fermées.")
    js = re.sub(r"<(?=!--|/?script)", r"\\x3c", boucles.garder("\n".join(trouves["script"])), flags=re.I)  # rien ne doit fermer la balise qui l'entoure
    bac = _script("bac-a-sable.js").replace("/*EXAMEN*/", _script("examen.js") if examen else "", 1)
    return {"html": reste.strip(), "css": "\n".join(trouves["style"]), "script": bac.replace("__SCENE__", js, 1)}


def monter(donnees_page: dict, titre: str, langue: str) -> str:
    r = donnees_page["marque"]["reglages"]
    familles = {"--police-titre": _POLICES[r["titres"]], "--police-texte": _POLICES[r["texte"]]}
    style = ("".join(_police(p) for p in dict.fromkeys(familles.values())) + ":root{" + "".join(f"{n}:'{p}';" for n, p in familles.items()) + "}"
             + ressource("lecteur/page.css").read_text(encoding="utf-8"))
    script = _script("page.js")
    # Seuls ces scripts-là ont le droit de tourner : celui de la page, et ceux des scènes sur mesure, tels qu'on les a lus.
    empreintes = "' '".join(_empreinte(x) for x in dict.fromkeys([script, *(s["code"]["script"] for s in donnees_page["scenes"] if s.get("code"))]))
    # « < » n'a pas d'autre sens dans du JSON : ainsi, aucun texte ne peut fermer la balise.
    contenu = json.dumps(donnees_page | {"mots": {n: dire(m, langue) for n, m in _MOTS.items()}}, ensure_ascii=False).replace("<", "\\u003c")
    page = ressource("lecteur/page.html").read_text(encoding="utf-8").replace("__LANGUE__", langue)
    page = re.sub(r"\{\{(.+?)\}\}", lambda m: html.escape(dire(m[1], langue)), page)  # les textes du modèle, avant ceux du récap
    morceaux = {"__EMPREINTE__": empreintes, "__TITRE__": html.escape(titre), "__STYLE__": style, "__DONNEES__": contenu, "__SCRIPT__": script}
    for marque_page, valeur in morceaux.items():
        avant, _, apres = page.partition(marque_page)
        page = avant + valeur + apres
    return page
