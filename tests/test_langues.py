"""La langue de l'app : elle est gardée, et rien de ce qui est montré n'est oublié."""
import ast
import json
import re
from pathlib import Path

import pytest
from conftest import KARIM, raconter as faire_raconter

from recap.communs.signalements import nombres
from recap.domaines.analyse import lier
from recap.domaines.recaps import raconter
from recap.domaines.recaps.recaps import en_clair
from recap.domaines.visuels import marques, musiques, page
from recap.moteurs import local
from recap.socle import catalogue, langues
from recap.socle.chemins import ressource
from recap.socle.langues.en import TEXTES

SRC = Path(langues.__file__).resolve().parents[2]
# Pour le modèle ou pour la console, jamais montré au créateur.
INTERNES = {"ReponseRefusee", "DemandeRefusee", "_Refus", "ValueError", "RuntimeError"}


@pytest.fixture
def anglais(client):
    client.put("/api/langue", json={"langue": "en"})
    return client


def _forme(n: ast.AST) -> list[str]:
    """Le texte écrit dans le code, avec {} à la place des valeurs."""
    if isinstance(n, ast.Constant):
        return [n.value] if isinstance(n.value, str) else []
    if isinstance(n, ast.JoinedStr):
        return ["".join(v.value if isinstance(v, ast.Constant) else "{}" for v in n.values)]
    if isinstance(n, ast.IfExp):
        return _forme(n.body) + _forme(n.orelse)
    if isinstance(n, ast.BinOp):
        return [g + "{}" for g in _forme(n.left)]
    return []


def _montres() -> set[str]:
    trouves = set()
    for f in SRC.rglob("*.py"):
        for n in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if isinstance(n, ast.Raise) and isinstance(n.exc, ast.Call) and ast.unparse(n.exc.func).split(".")[-1] not in INTERNES:
                trouves |= {t for a in n.exc.args for t in _forme(a)}
            elif isinstance(n, ast.Call) and ast.unparse(n.func).split(".")[-1] == "dire":
                trouves |= set(_forme(n.args[0]))
    return trouves


def test_la_langue_est_gardee(client, tmp_path):
    assert client.get("/api/langue").json() == {"langue": "fr"}
    assert client.put("/api/langue", json={"langue": "en"}).status_code == 204
    assert client.get("/api/langue").json() == {"langue": "en"} and langues.lire(tmp_path) == "en"
    assert client.put("/api/langue", json={"langue": "xx"}).status_code == 422
    (tmp_path / "langue.json").write_text("abîmé")
    assert client.get("/api/langue").json() == {"langue": "fr"}


def test_les_messages_suivent_la_langue(client):
    assert client.get("/api/recaps/99").json()["detail"] == "Ce récap n'existe pas."
    client.put("/api/langue", json={"langue": "en"})
    assert client.get("/api/recaps/99").json()["detail"] == "This recap doesn't exist."
    assert client.get("/api/evenements/99").json()["detail"] == "This event doesn't exist."


def test_un_texte_a_trous_garde_ses_valeurs():
    t = lambda x: langues.traduire(x, "en")
    assert t("Visages : à installer.") == "Faces: to be installed."
    assert t("Pas assez de matière pour le groupe, Léa. Ajoute une anecdote, puis réessaie.").startswith("Not enough material for the group, Léa.")
    assert t("Cette scène ne va pas : « duo » demande de 1 à 2 image(s), pas 0.") == "This scene doesn't work: “duo” needs 1 to 2 image(s), not 0."
    assert t("Texte inconnu") == "Texte inconnu" and t(None) is None
    assert langues.traduire("Le groupe", "fr") == "Le groupe"


def test_tout_ce_qui_est_montre_est_traduit():
    types = catalogue.lire_types(ressource("liens.md").read_text(encoding="utf-8"))
    livrees = [catalogue.lire_marque(p) for p in ressource("marques").glob("*.md") if p.name != "questions.md"]
    connus = {*_montres(), *(x.libelle for x in types), *(n for n, _ in catalogue.FAMILLES.values()), *musiques._NOMS.values(),
              *page._MOTS.values(), *(r for r, _ in local.MODELES.values()),
              *re.findall(r"\{\{(.+?)\}\}", ressource("lecteur/page.html").read_text(encoding="utf-8"))}
    for nom, texte, reglages in livrees:
        r = json.loads(reglages)
        connus |= {nom, texte, r["univers"], r["consigne_decors"], *r["interdits"]}
    assert sorted(t for t in connus if t not in TEXTES and re.search(r"[^\W\d_]{2}", t)) == []


def test_les_trous_sont_les_memes_des_deux_cotes():
    assert [t for t, traduit in TEXTES.items() if t.count("{}") != traduit.count("{}")] == []


def test_chaque_ton_livre_a_sa_traduction(anglais):
    tons = {x["nom"]: x["contenu"] for x in anglais.get("/api/tons").json()}
    assert set(tons) == {"Humor", "Warm", "Nature documentary"}
    assert all(re.search(r"^\*\*In one sentence:\*\* ", c, re.M) for c in tons.values())
    assert {p.name for p in ressource("guides").glob("*.md")} == {p.name for p in ressource("guides/en").glob("*.md")}


def test_ce_qui_est_livre_change_de_langue_mais_pas_ce_qui_est_au_createur(client):
    client.post("/api/marques", json={"nom": "Affiche à nous", "univers": "Soirée"})
    client.post("/api/tons", json={"nom": "Humour noir", "contenu": "Un ton écrit par le créateur du groupe."})
    client.put("/api/langue", json={"langue": "en"})
    lues = {m["nom"]: m for m in client.get("/api/marques").json()["marques"]}
    assert set(lues) == {"Poster", "Photo album", "Party night", "Affiche à nous"} and lues["Affiche à nous"]["univers"] == "Soirée"
    assert "Humour noir" in {x["nom"] for x in client.get("/api/tons").json()}
    assert "smiles" in {x["libelle"] for f in client.get("/api/familles").json() for x in f["types"]}
    assert "Faces" in {m["nom"] for m in client.get("/api/moteurs").json()}


def test_les_consignes_demandent_la_langue_choisie():
    assert "Écris en français." in raconter.consignes("fr", outil=True) and "Écris en anglais." in raconter.consignes("en", outil=False)
    assert "en anglais" in lier.consignes("en") and "Réponds en anglais" in marques.consignes("en")


def test_une_source_se_lit_en_anglais():
    source = {"personne": f"p{KARIM}", "lien": "sourit", "dans": {"oui": 6, "total": 6}, "hors": {"oui": 4, "total": 14},
              "contexte": {"lien": "est_a_cote_de", "autre": "p2"}}
    assert en_clair(source, {"sourit": "smiles", "est_a_cote_de": "is next to"}, {}, "en") == \
        "{p1} smiles · 6 out of 6 moments when: is next to {p2}, 4 out of 14 otherwise"


def test_les_nombres_se_lisent_aussi_en_anglais():
    assert nombres("Twenty-one photos, one friend, a hundred and five smiles") == {21, 105}


def test_la_page_parle_la_langue_demandee():
    marque = {**marques.completer({}), "roles": dict.fromkeys(marques.ROLES, "#000000")}
    assert "Watch</button>" in (en := page.exemple(marque, "titres", langue="en")) and '<html lang="en">' in en and "Keeper of the keys" in en
    assert "Regarder</button>" in (fr := page.exemple(marque, "titres")) and '<html lang="fr">' in fr and "{{" not in fr.split("<style>")[0]


def _cles_de_l_interface() -> dict[str, str]:
    texte = (ressource("interface/src/langues/en.ts")).read_text(encoding="utf-8")
    chaine = r'"(?:[^"\\]|\\.)*"'
    return {json.loads(a): json.loads(b) for a, b in re.findall(rf"^\s*({chaine}):\s*({chaine}),?$", texte, re.M)}


def test_l_interface_garde_ses_valeurs_et_ses_balises():
    textes = _cles_de_l_interface()
    assert len(textes) > 500
    marques_de = lambda t: sorted(set(re.findall(r"\{\w+\}|</?\w+>", t)))
    assert [t for t, traduit in textes.items() if marques_de(t) != marques_de(traduit)] == []


def test_une_histoire_garde_sa_langue(client, conteur, recap):
    versions = lambda: next(h for h in client.get(f"/api/recaps/{recap}").json()["histoires"] if h["personne_id"] == KARIM)["versions"]
    client.put("/api/langue", json={"langue": "en"})
    faire_raconter(client, recap)
    assert "Écris en anglais." in conteur.appels[-1].consignes and conteur.appels[-1].demande["guide"].startswith("# Guide: ")
    client.put("/api/langue", json={"langue": "fr"})
    ecrite = versions()[0]["id"]
    faire_raconter(client, recap, depuis=ecrite, a_refaire=["s1"])  # une scène à refaire suit les autres
    assert "Écris en anglais." in conteur.appels[-1].consignes
    faire_raconter(client, recap)
    assert "Écris en français." in conteur.appels[-1].consignes and conteur.appels[-1].demande["guide"].startswith("# Guide : ")
