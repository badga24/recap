"""Ce que l'app fait remarquer au créateur dans une histoire, sans bloquer. Elle ne sait pas vérifier le sens d'une phrase."""
import json
import re

from recap.communs.masque import VARIABLE, plier, variables

_UNITES = {n: i for i, n in enumerate("zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split())}
_UNITES |= {n: i for i, n in enumerate("""zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
sixteen seventeen eighteen nineteen""".split())}
_DIZAINES = {"vingt": 20, "vingts": 20, "trente": 30, "quarante": 40, "cinquante": 50, "soixante": 60,
             "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90}
_SEULS = ("un", "une", "one")  # le plus souvent des articles
_MOT = "|".join(sorted([*_UNITES, "une", *_DIZAINES, "cent", "cents", "hundred"], key=len, reverse=True))
_NOMBRE = re.compile(rf"\b(?:{_MOT})(?:(?:-|\s+et\s+|(?<=hundred)\s+and\s+|\s)(?:{_MOT}))*\b|\d+")
_VIDES = set("""avec dans pour sans plus moins leur leurs elle elles nous vous cette cela celui celle quand comme parler dire faire
etre avoir jamais toujours aucun aucune chose sujet propos blague blagues mention mentionner eviter evoquer
about avoid with from that this these those their them they your have been being when what never always anything mention joke jokes talk speak""".split())


def nombres(texte: str) -> set[int]:
    """En chiffres ou en lettres, en français ou en anglais."""
    trouves = set()
    for m in _NOMBRE.finditer(plier(VARIABLE.sub(" ", texte))):
        if m[0].isdigit():
            trouves.add(int(m[0]))
        elif m[0] not in _SEULS:
            trouves.add(_lire(m[0]))
    return trouves


def _lire(mots: str) -> int:
    total = 0
    for mot in re.split(r"[-\s]+", mots.replace("quatre-vingt", "quatrevingt")):
        if mot.startswith("quatrevingt"):
            total += 80
        elif mot.startswith("cent") or mot == "hundred":
            total = max(1, total) * 100
        else:
            total += _UNITES.get(mot, _DIZAINES.get(mot, 1 if mot == "une" else 0))
    return total


def signaler(contenu: dict, scene: dict, cible: int | None, a_eviter: list[str]) -> list[str]:
    sources = [contenu["sources"][x] for x in scene["sources"] if x in contenu["sources"]]
    ecrit = scene["texte"]
    permis = nombres(" ".join(s.get("texte", "") for s in sources))
    taux = set()
    for s in sources:
        for compte in (s.get(n) for n in ("dans", "hors", "photos")):
            if compte:
                permis |= {compte["oui"], compte["total"], compte["total"] - compte["oui"]}
                taux.add(compte["oui"] / compte["total"] if compte["total"] else None)
    remarques = [f"Le chiffre {n} n'est pas dans les sources de cette scène." for n in sorted(nombres(ecrit) - permis)]
    plie = plier(ecrit)
    textes = plier(" ".join(s.get("texte", "") for s in sources))
    for mots, attendu in ((("toujours", "always"), 1), (("jamais", "never"), 0)):
        ecrits = [m for m in mots if re.search(rf"\b{m}\b", plie)]
        if ecrits and attendu not in taux and not any(m in textes for m in mots):  # la source peut être dans l'autre langue
            remarques.append(f"« {ecrits[0]} » n'est vrai dans aucune des sources de cette scène.")
    mots = set(re.findall(r"\w{4,}", plie))
    for sujet in a_eviter:
        if commun := sorted(mots & (set(re.findall(r"\w{4,}", plier(VARIABLE.sub(" ", sujet)))) - _VIDES)):
            remarques.append(f"« {commun[0]} » fait penser à un sujet à éviter : {sujet}")
    vues = [contenu.get("descriptions", {}).get(i, []) for i in scene.get("images", [])]
    connues = {int(n) for n in re.findall(r"\bp(\d+)\b", json.dumps([sources, vues]))} | {cible}
    remarques += [f"{{p{p}}} n'est pas dans les sources de cette scène." for p in variables(ecrit) if p not in connues]
    return remarques
