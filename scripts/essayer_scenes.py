"""Essayer des scènes sur mesure : écrit la page, et la vidéo avec --video. Sans --photos, des personnes dessinées.

    python scripts/essayer_scenes.py SORTIE [--video] [--sombre] [--photos DOSSIER] [scene.html ...]
"""
import argparse
import random
from pathlib import Path

from PIL import Image, ImageDraw

from recap.domaines.visuels import exemples, films, marques, musiques, page
from recap.domaines.visuels.mise_en_scene import mettre_en_scene
from recap.socle import images

EXEMPLES = Path(__file__).resolve().parents[1] / "lecteur/scenes"
MUSIQUE = "app:grande-tablee"
CLAIR = {"fond": "#fff8f6", "texte": "#231917", "accent": "#b02f00", "sur_accent": "#ffffff", "accent_doux": "#ffdbd1", "sur_accent_doux": "#3b0900",
         "accent2": "#6c5d2f", "sur_accent2": "#ffffff"}
SOMBRE = {"fond": "#1b1411", "texte": "#f6e9df", "accent": "#e8a33d", "sur_accent": "#2a1800", "accent_doux": "#4a2433", "sur_accent_doux": "#ffd9e4",
          "accent2": "#c2496b", "sur_accent2": "#ffffff"}
TEXTES = {"polaroids": "Sept photos, sept fois le même pull. On a fini par croire qu'il était cousu sur toi.",
          "lampe": "Minuit, plus de courant. Tu avais juré savoir où était le compteur.",
          "eclats": "9 assiettes cassées cette année. Tu les as toutes recollées, sauf une.",
          "photo": "Toujours à l'heure. Enfin, à l'heure de quelqu'un.",
          "affiche": "Tu arrives toujours en dernier. Et tu repars avec le dessert.",
          "crayon": "Sacré roi du barbecue, à l'unanimité moins une voix : la sienne.",
          "manege": "Une valse, puis deux. À la troisième, plus personne ne savait qui menait.",
          "mosaique": "Tout le monde a pris la même photo. Personne n'a pris la même."}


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
    return _photo(im, visages)


def _photo(im: Image.Image, visages: list) -> dict:
    return {"src": page._en_ligne(images.en_jpeg(im, 85), "image/jpeg"), "l": im.width, "h": im.height, "visages": visages}


def photos(dossier: Path | None) -> list[dict]:
    if not dossier:
        return [dessiner_photo(n) for n in range(9)]
    trouvees = sorted(p for p in dossier.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".heic"})[:9]
    if not trouvees:
        raise SystemExit(f"Aucune photo dans {dossier}.")
    return [_photo(images.lire(p, 1500), []) for p in trouvees]


def _combien(f: Path) -> int:
    """Autant de photos que la scène en accepte, si elle le dit."""
    try:
        return exemples.lire_fiche(f.stem, f.read_text(encoding="utf-8"))["photos"][1]
    except ValueError:
        return 1


def composer(fichiers: list[Path], vues: list[dict], sombre: bool = False, export: bool = False, combien: int | None = None, texte: str | None = None) -> str:
    """« combien » photos et « texte » : les mêmes pour toutes les scènes. Sinon, à chacune les siens."""
    reglages = marques.completer({"reglages": {"mouvement": "present"}})["reglages"]
    connues = {f"e{n}": {"format": "portrait", "personnes": 1} for n in range(len(vues))}

    def de_l_app(role: str, texte: str, siennes: list[str]) -> dict:
        scene = {"id": "s", "role": role, "texte": texte, "images": siennes}
        s = mettre_en_scene([scene, scene], connues, reglages)[0]  # deux : la dernière d'une histoire est toujours un final
        return {"modele": s["modele"], "champs": s["champs"], "images": [vues[int(i[1:])] for i in s["images"]], "duree": s["duree_ms"], "entree": "glisser"}

    scenes = [{"modele": "ouverture", "champs": {"titre": "Des scènes sur mesure", "pour": "Karim", "sousTitre": "Essai"}, "images": [], "duree": 3600, "entree": "fondu"}]
    for n, f in enumerate(fichiers):
        siennes = [f"e{(n + i) % len(vues)}" for i in range(_combien(f) if combien is None else combien)]
        dit = texte or TEXTES.get(f.stem, "Une phrase pour voir. Puis une autre, un peu plus longue.")
        scenes.append({"modele": "sur_mesure", "champs": {"texte": dit}, "images": [vues[int(i[1:])] for i in siennes], "duree": 8000,
                       "entree": ("glisser", "poser", "volet")[n % 3], "code": page.lire_scene(f.read_text(encoding="utf-8")), "repli": de_l_app("", dit, siennes)})
    scenes.append(de_l_app("Compliment", "Et sans toi, on mangerait encore dans du carton.", ["e0"]))
    return page.monter({"graine": 7, "export": export, "marque": {"reglages": reglages, "roles": SOMBRE if sombre else CLAIR}, "tempo": musiques.tempo(MUSIQUE),
                        "musique": None if export else page._musique(Path(), MUSIQUE), "scenes": scenes}, "Essai de scènes", "fr")


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("sortie", type=Path)
    a.add_argument("scenes", type=Path, nargs="*")
    a.add_argument("--photos", type=Path)
    a.add_argument("--video", action="store_true")
    a.add_argument("--sombre", action="store_true")
    o = a.parse_args()
    fichiers = o.scenes or [EXEMPLES / f"{e['id']}.html" for e in exemples.lister()]
    o.sortie.mkdir(parents=True, exist_ok=True)
    vues = photos(o.photos)
    (o.sortie / "page.html").write_text(composer(fichiers, vues, o.sombre), encoding="utf-8")
    print(f"Page : {o.sortie / 'page.html'}")
    if o.video:
        films.filmer(composer(fichiers, vues, o.sombre, export=True), musiques.chemin(Path(), MUSIQUE), o.sortie / "video.mp4",
                     lambda part: print(f"\rVidéo : {part:.0%}", end="", flush=True))
        print(f"\nVidéo : {o.sortie / 'video.mp4'}")


if __name__ == "__main__":
    main()
