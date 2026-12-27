"""Les modèles de scène, et la mise en scène faite par l'app, sans IA."""
import itertools
import re

from recap.communs.masque import plier
from recap.communs.signalements import nombres

MODELES = {  # images au moins, au plus, puis les champs où va le texte, dans l'ordre de lecture
    "titre": (0, 1, ("texte",)), "photo": (1, 1, ("texte",)), "mosaique": (3, 9, ("texte",)), "chiffre": (0, 1, ("nombre", "texte")),
    "comparaison": (2, 2, ("gauche", "droite")), "duo": (1, 2, ("texte",)), "citation": (0, 1, ("texte", "citation")),
    "extrait_video": (1, 1, ("texte",)), "diplome": (0, 1, ("texte",)), "final": (1, 1, ("texte",)),
}
Modeles = dict[str, tuple[int, int, tuple[str, ...]]]
ENTREES = {"aucun": ["fondu"], "discret": ["fondu", "poser", "glisser"], "present": ["glisser", "poser", "zoom", "volet", "fondu"],
           "spectaculaire": ["eclat", "volet", "zoom", "glisser", "poser", "fondu"]}
DUREE_MIN, DUREE_LECTURE_MAX, DUREE_MAX = 3000, 10_000, 15_000
_ALLURE = {"lent": 1.25, "normal": 1.05, "rapide": 1.0}
_PHRASES = re.compile(r"(?<=[.!?…])\s+")


def temps_de_lecture(texte: str) -> int:
    return min(DUREE_LECTURE_MAX, max(DUREE_MIN, 1500 + 300 * len(texte.split())))


def repartir(modele: str, texte: str) -> dict[str, str] | None:
    """Range le texte dans les champs du modèle, sans rien réécrire. Vide si ce texte ne s'y prête pas."""
    if modele == "chiffre":
        # Le premier : dans « 20 photos sur 47 », c'est 20 qui raconte. Une année n'est pas un compte.
        trouves = [n for n in sorted(nombres(texte), key=lambda n: _place(texte, n)) if n > 0 and not 1900 <= n < 2100]
        return {"nombre": str(trouves[0]), "texte": texte} if trouves else None
    if modele == "comparaison":
        phrases = _PHRASES.split(texte)
        milieu = (len(phrases) + 1) // 2
        return {"gauche": " ".join(phrases[:milieu]), "droite": " ".join(phrases[milieu:])} if len(phrases) > 1 else None
    if modele == "citation":
        m = re.fullmatch(r"(.*?)\s*(«.+?»|“.+?”|\"[^\"]+\")\s*(.*?)", texte, re.S)
        if m and not (m[1] and m[3]):
            return {"citation": m[2], **({"texte": m[1] or m[3]} if m[1] or m[3] else {})}
        return {"citation": texte}
    return {"texte": texte}


def _place(texte: str, n: int) -> int:
    m = re.search(rf"\b{n}\b", texte)
    return m.start() if m else len(texte)


def texte_intact(champs: dict[str, str], texte: str) -> bool:
    """Le texte peut être réparti entre les champs, pas réécrit."""
    morceaux = [" ".join(v.split()) for n, v in champs.items() if n != "nombre" and v.strip()]
    return any(" ".join(ordre) == " ".join(texte.split()) for ordre in itertools.permutations(morceaux))


def permises(mouvement: str) -> list[str]:
    return ENTREES[mouvement]


def mettre_en_scene(scenes: list[dict], images: dict[str, dict], reglages: dict) -> list[dict]:
    """scenes : id, role, texte, images. images : identifiant -> format. Rend une mise en scène variée et toujours correcte."""
    utilisees = {i for s in scenes for i in s["images"]}
    rendues: list[dict] = []
    for n, s in enumerate(scenes):
        siennes = [i for i in s["images"] if i in images]
        role, dernier = plier(s["role"]), n == len(scenes) - 1
        if (dernier or "compliment" in role) and not siennes:
            # La dernière image reste en tête : on en emprunte une à l'histoire plutôt que de finir sans.
            siennes = [i for i in images if i in utilisees][-1:]
        choix = _choix(role, dernier, s["texte"], siennes, images)
        avant = rendues[-1]["modele"] if rendues else None
        modele, champs = next(((m, c) for m, c in choix if m != avant), choix[0])
        rendues.append(completer({"id": s["id"], "modele": modele, "champs": champs, "images": siennes[:MODELES[modele][1]],
                                  "entree": permises(reglages["mouvement"])[n % len(permises(reglages["mouvement"]))], "decor": None}, reglages))
    return rendues


def _choix(role: str, dernier: bool, texte: str, images: list[str], formats: dict[str, dict]) -> list[tuple[str, dict]]:
    """Les modèles qui conviennent, le meilleur d'abord. « titre » convient toujours."""
    ordre = []
    if "titre" in role or "title" in role:
        ordre.append("diplome")
    if dernier or "compliment" in role:
        ordre.append("final")
    if any(formats[i]["format"] == "video" for i in images):
        ordre.append("extrait_video")
    if re.search(r"«[^»]{12,}»|“[^”]{12,}”|\"[^\"]{12,}\"", texte):
        ordre.append("citation")
    ordre += {0: ["chiffre"], 1: ["chiffre", "photo"] if re.match(r"\W*\w+\W+\w*\W*\d|\d", texte) else ["photo", "chiffre"],
              2: ["comparaison", "duo"]}.get(len(images), ["mosaique", "duo"])
    choix = [(m, c) for m in dict.fromkeys([*ordre, "titre"]) if len(images) >= MODELES[m][0] and (c := repartir(m, texte))]
    return choix


def completer(scene: dict, reglages: dict) -> dict:
    """Une durée qui laisse le temps de lire."""
    texte = " ".join(v for n, v in scene["champs"].items() if n != "nombre")
    calme = int(temps_de_lecture(texte) * _ALLURE[reglages["rythme"]]) + 250 * len(scene["images"])
    demandee = scene.get("duree_ms")
    return {**scene, "duree_ms": min(DUREE_MAX, max(temps_de_lecture(texte), demandee) if demandee else calme)}
