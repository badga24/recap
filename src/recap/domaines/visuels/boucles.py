"""Pose une garde dans chaque boucle d'une scène sur mesure : `while (true)` devient `while (__tour()&&(true))`.

Chrome fait tourner une scène à part, mais dans Firefox une scène qui boucle gèle toute la page : rien, du dehors, ne peut alors l'arrêter.
__tour (lecteur/bac-a-sable.js) lève une erreur quand la scène ne rend pas la main. Seule la condition change : pas besoin de comprendre le reste.
"""
import re

_ESPACE = re.compile(r"\s+|//[^\n]*|/\*.*?\*/", re.S)
_MOT = re.compile(r"[\w$\u0080-\uffff]+")
_CHAINE = re.compile(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"", re.S)
_REGEX = re.compile(r"/(?:[^/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/\w*")
_FERME = {")": "(", "]": "[", "}": "{"}
# Après ces mots, « / » ouvre une expression régulière ; après un autre mot, il divise.
_AVANT_VALEUR = {"return", "typeof", "case", "do", "else", "in", "of", "instanceof", "new", "delete", "void", "throw", "await", "yield"}


class _Illisible(Exception):
    pass


def garder(js: str) -> str:
    """Un script qu'on ne sait pas découper est rendu tel quel : le navigateur dira ce qui ne va pas."""
    try:
        ajouts = sorted(_ajouts(js), key=lambda x: x[0])
    except _Illisible:
        return js
    morceaux, avant = [], 0
    for ou, texte in ajouts:
        morceaux += [js[avant:ou], texte]
        avant = ou
    return "".join([*morceaux, js[avant:]])


def _ajouts(js: str) -> list[tuple[int, str]]:
    """Ce qu'il faut insérer, et où."""
    ajouts: list[tuple[int, str]] = []
    pile: list[dict] = []  # les parenthèses, crochets, accolades et textes à trous encore ouverts
    i, avant, boucle = 0, "", None  # avant : le dernier signe lu ; boucle : « while » ou « for », en attendant sa parenthèse
    while i < len(js):
        if pile and pile[-1]["signe"] == "`":
            i, ouvert = _dans_un_texte(js, i)
            avant = "`"
            pile.append({"signe": "${"}) if ouvert else pile.pop()
            continue
        if m := _ESPACE.match(js, i):
            i = m.end()
            continue
        c = js[i]
        if pile:
            pile[-1]["dernier"] = i
        if m := _MOT.match(js, i):
            if avant != "." and m[0] in ("while", "for"):
                boucle = m[0]
            elif m[0] != "await":  # for await (…)
                boucle = None
            avant, i = m[0], m.end()
            continue
        if c in "'\"":
            if not (m := _CHAINE.match(js, i)):
                raise _Illisible
            avant, i = "x", m.end()
            continue
        if c == "/" and _attend_une_valeur(avant):
            if not (m := _REGEX.match(js, i)):
                raise _Illisible
            avant, i = "x", m.end()
            continue
        if c == "`":
            pile.append({"signe": "`"})
        elif c in "([{":
            pile.append({"signe": c, "boucle": boucle if c == "(" else None, "debut": i + 1, "coupes": []})
        elif c in ")]}":
            if not pile or pile[-1]["signe"] != ("${" if c == "}" and pile[-1]["signe"] == "${" else _FERME[c]):
                raise _Illisible
            ferme = pile.pop()
            ajouts += _garde(js, ferme, i)
            avant, i, boucle = "boucle)" if ferme.get("boucle") else c, i + 1, None
            continue
        elif c == ";" and pile and pile[-1].get("boucle") == "for":
            pile[-1]["coupes"].append(i)
        boucle = None
        avant = js[i - 1:i + 1] if c in "+-" and js[i - 1:i + 1] in ("++", "--") else c
        i += 1
    if pile:
        raise _Illisible
    return ajouts


def _dans_un_texte(js: str, i: int) -> tuple[int, bool]:
    """Jusqu'au bout d'un texte entre accents graves, ou jusqu'à son prochain trou."""
    while i < len(js):
        if js[i] == "\\":
            i += 2
        elif js[i] == "`":
            return i + 1, False
        elif js.startswith("${", i):
            return i + 2, True
        else:
            i += 1
    raise _Illisible


def _attend_une_valeur(avant: str) -> bool:
    if _MOT.fullmatch(avant):
        return avant in _AVANT_VALEUR
    return avant not in (")", "]", "}", "`", "++", "--")


def _garde(js: str, ferme: dict, fin: int) -> list[tuple[int, str]]:
    # Un retour à la ligne avant la parenthèse : la condition peut finir par un commentaire.
    if ferme.get("boucle") == "while":
        return [(ferme["debut"], "__tour()&&("), (fin, "\n)")]
    if ferme.get("boucle") == "for" and len(ferme["coupes"]) == 2:  # « for (x of liste) » a toujours une fin
        debut, fin = ferme["coupes"][0] + 1, ferme["coupes"][1]
        vide = not _ESPACE.sub("", js[debut:fin])
        return [(debut, "__tour()" if vide else "__tour()&&("), *([] if vide else [(fin, "\n)")])]
    return []
