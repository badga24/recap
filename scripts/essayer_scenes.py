"""Essayer des scènes sur mesure : écrit la page, et la vidéo avec --video. Sans --photos, des personnes dessinées.

    python scripts/essayer_scenes.py SORTIE [--video] [--sombre] [--photos DOSSIER] [scene.html ...]
"""
import argparse
from pathlib import Path

from recap.domaines.visuels import essai, exemples, films, musiques, page
from recap.domaines.visuels.essai import MUSIQUE
from recap.socle import images

EXEMPLES = Path(__file__).resolve().parents[1] / "lecteur/scenes"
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


def photos(dossier: Path | None) -> list[dict]:
    if not dossier:
        return [essai.dessiner_photo(n) for n in range(9)]
    trouvees = sorted(p for p in dossier.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".heic"})[:9]
    if not trouvees:
        raise SystemExit(f"Aucune photo dans {dossier}.")
    return [essai.en_photo(images.lire(p, 1500), []) for p in trouvees]


def _combien(f: Path) -> int:
    """Autant de photos que la scène en accepte, si elle le dit."""
    try:
        return exemples.lire_fiche(f.stem, f.read_text(encoding="utf-8"))["photos"][1]
    except ValueError:
        return 1


def composer(fichiers: list[Path], vues: list[dict], sombre: bool = False, export: bool = False, combien: int | None = None, texte: str | None = None) -> str:
    """« combien » photos et « texte » : les mêmes pour toutes les scènes. Sinon, à chacune les siens."""
    scenes = [{"modele": "ouverture", "champs": {"titre": "Des scènes sur mesure", "pour": "Karim", "sousTitre": "Essai"}, "images": [], "duree": 3600, "entree": "fondu"}]
    for n, f in enumerate(fichiers):
        siennes = [vues[(n + i) % len(vues)] for i in range(_combien(f) if combien is None else combien)]
        dit = texte or TEXTES.get(f.stem, "Une phrase pour voir. Puis une autre, un peu plus longue.")
        scenes.append(essai.en_scene(page.lire_scene(f.read_text(encoding="utf-8")), dit, siennes, 8000, ("glisser", "poser", "volet")[n % 3]))
    scenes.append(essai.de_l_app("Compliment", "Et sans toi, on mangerait encore dans du carton.", vues[:1]))
    return page.monter({"graine": 7, "export": export, "marque": {"reglages": essai.reglages(), "roles": SOMBRE if sombre else essai.CLAIR}, "tempo": musiques.tempo(MUSIQUE),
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
