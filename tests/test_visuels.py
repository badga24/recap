import base64
import hashlib
import io
import itertools
import json
import re
import wave
from typing import ClassVar

import pytest
from conftest import KARIM, histoire, png, raconter
from PIL import Image

from recap.communs.contrat import ReponseRefusee
from recap.domaines.visuels import contrat, films, marques, musiques
from recap.domaines.visuels.mise_en_scene import mettre_en_scene, repartir

ROLES = {"fond": "#fff8f6", "texte": "#231917", "accent": "#b02f00", "sur_accent": "#ffffff", "accent_doux": "#ffdbd1", "sur_accent_doux": "#3b0900",
         "accent2": "#6c5d2f", "sur_accent2": "#ffffff"}
MARQUE = marques.completer({"reglages": {"decors": "dessins"}}) | {"roles": ROLES}


# ---- Mise en scène ----

TEXTES = ["Trois photos, trois fois la pince à la main.", "Une phrase. Puis une autre.", "Ta phrase de l'année : « Je reviens dans deux minutes »", "Rien."]


@pytest.mark.parametrize("mouvement", marques.REGLAGES["mouvement"])
def test_mise_en_scene_de_l_app_toujours_acceptee(mouvement):
    """Elle passe les mêmes vérifications que celle d'un modèle, quel que soit le nombre d'images."""
    reglages = {**MARQUE["reglages"], "mouvement": mouvement}
    images = {f"e{n}": {"format": "video" if n == 4 else "portrait", "personnes": 1} for n in range(12)}
    for combien, texte, role in itertools.product(range(11), TEXTES, ("Accroche", "Titre officiel", "Compliment")):
        scenes = [{"id": f"s{n}", "role": role, "texte": texte, "images": [f"e{i}" for i in range(combien)]} for n in range(3)]
        for s, rendue in zip(scenes, mettre_en_scene(scenes, images, reglages)):
            raisons, _ = contrat.verifier_scene(rendue, s["texte"], set(images), reglages)
            assert not raisons, (combien, texte, rendue)


def test_repartir_sans_reecrire():
    assert repartir("chiffre", "20 photos sur 47 en 2026.") == {"nombre": "20", "texte": "20 photos sur 47 en 2026."}
    assert repartir("chiffre", "Aucun compte ici.") is None
    assert repartir("comparaison", "Le matin, tu dors. Le soir aussi.") == {"gauche": "Le matin, tu dors.", "droite": "Le soir aussi."}
    assert repartir("comparaison", "Une seule phrase.") is None
    assert repartir("citation", "Tu l'as dit : « J'arrive »") == {"citation": "« J'arrive »", "texte": "Tu l'as dit :"}


def scene(**reste):
    return {"id": "s1", "modele": "photo", "champs": {"texte": "Tu souris 6 fois sur 12."}, "images": ["e1"], "entree": "fondu", "duree_ms": 500, "decor": None} | reste


@pytest.mark.parametrize("changement, raison", [
    ({"champs": {"texte": "Tu souris 7 fois sur 12."}}, "le texte a changé"),
    ({"images": ["e9"]}, "e9 n'existe pas"),
    ({"images": []}, "demande 1 image"),
    ({"modele": "mosaique"}, "demande de 3 à 9 image"),
    ({"modele": "hologramme"}, "n'existe pas"),
    ({"modele": "chiffre", "champs": {"nombre": "8", "texte": "Tu souris 6 fois sur 12."}}, "doit être un nombre du texte"),
    ({"champs": {"texte": "Tu souris 6 fois sur 12.", "citation": "x"}}, "n'a pas de champ citation"),
])
def test_scene_refusee(changement, raison):
    raisons, _ = contrat.verifier_scene(scene(**changement), "Tu souris 6 fois sur 12.", {"e1", "e2"}, MARQUE["reglages"])
    assert raison in " ".join(raisons)


def test_scene_trop_courte_rallongee():
    _, propre = contrat.verifier_scene(scene(entree="explosion"), "Tu souris 6 fois sur 12.", {"e1"}, MARQUE["reglages"])
    assert propre["duree_ms"] == 1500 + 300 * 6 and propre["entree"] == "glisser"


# ---- Dessins ----

def test_svg_reecrit():
    propre = contrat.nettoyer_svg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" onload="x()"><script>alert(1)</script><style>*{}</style>'
        '<g stroke="encre" onclick="x()"><path d="M1 2L3 4" style="x" fill="url(#a)"/><image href="http://x"/><a href="javascript:x()"><rect/></a>'
        '<foreignObject><img/></foreignObject><circle cx="5" cy="5" r="4" fill="accent"/></g></svg>')
    assert propre == ('<svg viewBox="0 0 200 200" aria-hidden="true" fill="none"><g stroke="currentColor"><path d="M1 2L3 4" fill="currentColor"></path>'
                      '<circle cx="5" cy="5" r="4" fill="var(--accent)"></circle></g></svg>')


@pytest.mark.parametrize("svg", ["", "<svg>", "<div/>", "<svg></svg>", '<!DOCTYPE svg [<!ENTITY a "b">]><svg><path d="M0 0"/></svg>', "<svg>" + "<g/>" * 9000 + "</svg>"])
def test_svg_refuse(svg):
    with pytest.raises(ValueError):
        contrat.nettoyer_svg(svg)


def test_dessins_rates_laisses_de_cote():
    d = {"creation": 1, "dessins": [{"scene": "s1"}, {"scene": "s2"}]}
    r = lambda *svgs: {"contrat": "decor/1", "creation": 1, "dessins": [{"scene": f"s{n}", "svg": s} for n, s in enumerate(svgs, 1)]}
    assert list(contrat.verifier_decor(d, r('<svg><path d="M0 0L9 9"/></svg>', "raté"))) == ["s1"]
    with pytest.raises(ReponseRefusee):
        contrat.verifier_decor(d, r("raté", "raté"))


# ---- Marques ----

def test_palette_toujours_lisible():
    r = marques.roles_lisibles(dict.fromkeys(marques.ROLES, "#808080"))
    assert all(marques.contraste(r[a], r[b]) >= 4.5 for a, b in marques._PAIRES)
    assert marques.roles_lisibles(ROLES) == ROLES  # une bonne palette ne bouge pas


def test_deduction_verifiee():
    d = marques.demande("Des formes rondes, et que ça bouge.", [], {"mode": "sombre"})
    regle = lambda v, o="dit", p="formes rondes": {"valeur": v, "origine": o, "d_apres": p}
    r = marques.verifier(d, {"contrat": "deduire_marque/1", "reglages": {
        "formes": regle("arrondi"), "mouvement": regle("present", p="ça tourne"), "rythme": regle("supersonique"), "mode": regle("clair")},
        "univers": "Un salon.", "consigne_decors": "", "interdits": ["néons"], "couleurs_suggerees": ["#112233", "rouge"], "questions": ["a", "b", "c", "d"]})
    assert r["reglages"]["formes"] == "arrondi" and r["origines"]["formes"] == {"origine": "dit", "d_apres": "formes rondes"}
    assert r["origines"]["mouvement"] == {"origine": "deduit"}  # ce passage n'est pas dans le texte
    assert r["reglages"]["rythme"] == "normal" and "rythme" in r["corriges"]
    assert r["reglages"]["mode"] == "sombre"  # verrouillé
    assert r["couleurs_suggerees"] == ["#112233"] and len(r["questions"]) == 3


def test_marques_du_createur(client):
    fournies = client.get("/api/marques").json()["marques"]
    assert [m["nom"] for m in fournies] == ["Affiche", "Album photo", "Soirée"] and all(m["fourni"] for m in fournies)
    assert client.put(f"/api/marques/{fournies[0]['id']}", json={"nom": "x"}).status_code == 409
    id_ = client.post("/api/marques", json={"nom": "La mienne", "couleurs": ["#112233", "bleu"], "reglages": {"formes": "pilule", "mode": "?"}}).json()["id"]
    m = next(m for m in client.get("/api/marques").json()["marques"] if m["id"] == id_)
    assert m["couleurs"] == ["#112233"] and m["reglages"]["formes"] == "pilule" and m["reglages"]["mode"] == "clair"
    assert client.delete(f"/api/guides/{id_}").status_code == 204


def test_un_exemple_par_style(client):
    exemple = lambda **x: client.post("/api/marques/exemple", json={"style": "titres", "reglages": {}, "roles": ROLES} | x)
    scenes = lambda style: [(s["modele"], len(s["images"])) for s in donnees_de(exemple(style=style).text)["scenes"]]
    assert scenes("titres") == [("ouverture", 0)] and scenes("photos") == [("photo", 1)] and scenes("formes") == [("chiffre", 1)]
    assert scenes("mouvement") == [("ouverture", 0), ("chiffre", 0)]
    assert [donnees_de(exemple(style=s).text)["fige"] for s in ("titres", "photos", "formes", "mouvement")] == [True, True, True, False]
    assert not donnees_de(exemple(style="mouvement").text)["lance"] and donnees_de(exemple(style="mouvement", lance=True).text)["lance"]
    assert exemple(roles={"fond": "red"}).status_code == 422 and exemple(style="?").status_code == 422


def test_signature(client):
    lire = lambda: client.get("/api/marques").json()
    creer_marque = lambda nom: client.post("/api/marques", json={"nom": nom}).json()["id"]
    assert lire()["signature"] is None  # les modèles livrés n'en sont pas une
    premiere, seconde = creer_marque("La mienne"), creer_marque("Une autre")
    assert lire()["signature"] == premiere
    assert client.put(f"/api/marques/{seconde}/signature").status_code == 204
    assert client.put(f"/api/marques/{seconde}", json={"nom": "Renommée"}).status_code == 204
    assert lire()["signature"] == seconde  # la modifier ne la perd pas
    assert client.put(f"/api/marques/{lire()['marques'][0]['id']}/signature").status_code == 404
    client.delete(f"/api/guides/{seconde}")
    assert lire()["signature"] == premiere


# ---- Visuels ----

@pytest.fixture
def raconte(client, recap):
    assert raconter(client, recap).status_code == 201
    return recap


def creer(client, recap, marque="Album photo", **reste):
    id_ = next(m["id"] for m in client.get("/api/marques").json()["marques"] if m["nom"] == marque)
    r = client.post(f"/api/recaps/{recap}/visuels", json={"marque_id": id_, "roles": ROLES, "personne_id": KARIM} | reste)
    if "session" in r.json():
        client.app.state.ouvriers.attendre(r.json()["session"], 20)
    return r


def donnees_de(page: str) -> dict:
    return json.loads(re.search(r'<script type="application/json" id="donnees">(.*?)</script>', page, re.S)[1])


def test_page_autonome(client, raconte):
    v = creer(client, raconte).json()["id"]
    page = client.get(f"/api/visuels/{v}/page").text
    d = donnees_de(page)
    assert d["scenes"][0]["champs"] == {"titre": "Le titre", "pour": "Karim", "sousTitre": "2026"} and len(d["scenes"]) == 3
    assert not [u for u in re.findall(r"https?://[^\"'\s<>\\)]+", page) if "w3.org" not in u], "rien ne doit venir d'Internet"
    script = re.search(r"<script>(.*?)</script>", page, re.S)[1]
    assert f"sha256-{base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()}" in page
    image = Image.open(io.BytesIO(base64.b64decode(d["scenes"][1]["images"][0]["src"].partition(",")[2])))
    assert not image.getexif()
    r = client.get(f"/api/visuels/{v}/page?telecharger=true")
    assert "attachment" in r.headers["content-disposition"]


def test_texte_ne_sort_pas_de_ses_guillemets(client, raconte):
    client.put(f"/api/recaps/{raconte}", json={"titre": "</script><script>alert(1)//<!--", "evenements": [1]})
    page = client.get(f"/api/visuels/{creer(client, raconte).json()['id']}/page").text
    assert "<script>alert" not in page and donnees_de(page)["scenes"][0]["champs"]["sousTitre"] == "</script><script>alert(1)//<!--"


def test_il_faut_une_histoire(client, recap):
    assert creer(client, recap).status_code == 409


def test_photo_supprimee_apres_coup(client, raconte):
    v = creer(client, raconte).json()["id"]
    for f in client.get("/api/evenements/1").json()["fichiers"]:
        client.delete(f"/api/fichiers/{f['id']}")
    assert not any(s["images"] for s in donnees_de(client.get(f"/api/visuels/{v}/page").text)["scenes"])


def test_corriger_une_scene(client, raconte):
    v = client.get(f"/api/visuels/{creer(client, raconte).json()['id']}").json()
    s = v["scenes"][0]
    corriger = lambda **x: client.post(f"/api/visuels/{v['id']}/corrections", json=[{k: s[k] for k in ("id", "modele", "images", "duree_ms", "entree")} | x])
    nouveau = client.get(f"/api/visuels/{corriger(modele='titre', images=[], duree_ms=9000).json()['id']}").json()
    assert nouveau["choisie"] and nouveau["version"] == 2
    assert (nouveau["scenes"][0]["modele"], nouveau["scenes"][0]["duree_ms"]) == ("titre", 9000)
    assert corriger(modele="mosaique").status_code == 409
    assert corriger(images=[999]).status_code == 409


def test_changer_de_marque_garde_la_mise_en_scene(client, raconte):
    v = creer(client, raconte).json()["id"]
    avant, apres = (client.get(f"/api/visuels/{i}").json() for i in (v, creer(client, raconte, "Affiche", depuis=v).json()["id"]))
    assert avant["scenes"] == apres["scenes"] and apres["marque"]["nom"] == "Affiche"


def test_a_revoir_si_l_histoire_change(client, raconte):
    creer(client, raconte)
    karim = lambda: next(h for h in client.get(f"/api/recaps/{raconte}").json()["histoires"] if h["personne_id"] == KARIM)
    assert not karim()["visuels"][0]["a_revoir"]
    raconter(client, raconte)
    client.put(f"/api/creations/{karim()['versions'][0]['id']}/choisie")
    assert karim()["visuels"][0]["a_revoir"]


def mise_en_scene(d, **reste):
    return {"contrat": "mettre_en_scene/1", "creation": d["creation"], "scenes": [
        {"id": s["id"], "modele": "titre", "champs": {"texte": s["texte"]}, "images": [], "duree_ms": 5000, "entree": "fondu", "decor": "Une clé"} | reste
        for s in d["scenes"]]}


def test_mise_en_scene_par_un_modele(client, raconte, conteur):
    conteur.appels.clear()
    conteur.prevues = [lambda d: mise_en_scene(d, modele="photo"), mise_en_scene]
    assert creer(client, raconte, moteur_id=5, indications="Plus sobre pour Karim").status_code == 201
    premier, second = conteur.appels
    assert "Karim" not in premier.texte and "Anna" not in premier.texte and "{p1}" in premier.demande["indications"]
    assert not premier.images and "demande 1 image" in second.texte
    v = client.get(f"/api/recaps/{raconte}").json()["histoires"]
    id_ = next(h for h in v if h["personne_id"] == KARIM)["visuels"][0]["id"]
    assert [s["decor"] for s in client.get(f"/api/visuels/{id_}").json()["scenes"]] == ["Une clé"] * 2

    conteur.prevues = [lambda d: {"contrat": "decor/1", "creation": d["creation"], "dessins": [{"scene": "s1", "svg": '<svg><path d="M0 0L9 9" stroke="accent"/></svg>'}]}]
    r = client.post(f"/api/visuels/{id_}/decors", json={"moteur_id": 5})
    client.app.state.ouvriers.attendre(r.json()["session"], 20)
    dessines = client.get(f"/api/visuels/{id_ + 1}").json()["scenes"]
    assert [s["dessine"] for s in dessines] == [True, False]
    assert "var(--accent)" in donnees_de(client.get(f"/api/visuels/{id_ + 1}/page").text)["scenes"][1]["dessin"]


def test_dessin_glisse_dans_la_mise_en_scene_ignore():
    d = {"creation": 1, "scenes": [{"id": "s1", "texte": "Tu souris 6 fois sur 12."}], "images": [{"id": "e1"}], "decors_permis": True,
         "modeles": [{"id": "photo", "images": [1, 1], "champs": ["texte"]}]}
    [s] = contrat.verifier(d, {"contrat": "mettre_en_scene/1", "creation": 1, "scenes": [scene(dessin="<script>")]}, MARQUE["reglages"])
    assert "dessin" not in s


# ---- Musiques et vidéo ----

def son() -> bytes:
    sortie = io.BytesIO()
    with wave.open(sortie, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(8000)
        w.writeframes(b"\0\1" * 8000)
    return sortie.getvalue()


def test_les_plans_suivent_le_tempo_d_un_morceau_fourni():
    for m in ("coin-du-feu", "derniere-page", "grande-tablee"):
        assert 60 <= musiques.tempo(f"app:{m}") <= 140
    assert musiques.tempo("moi:0123456789ab") is musiques.tempo(None) is None


def test_musiques(client):
    assert len(client.get("/api/musiques").json()) == 3
    id_ = client.post("/api/musiques?nom=Notre chanson.wav", content=son()).json()["id"]
    assert client.get("/api/musiques").json()[-1] == {"id": id_, "nom": "Notre chanson", "fournie": False}
    assert client.get(f"/api/musiques/{id_}").headers["content-type"] == "audio/mp4"
    assert client.post("/api/musiques?nom=x.mp3", content=b"pas du son").status_code == 422
    assert client.delete(f"/api/musiques/{id_}").status_code == 204
    assert client.delete("/api/musiques/app:coin-du-feu").status_code == 422
    assert client.get("/api/musiques/app:..%2f..%2fREADME").status_code == 404


def test_la_couverture_garde_la_signature_du_dernier_visuel(client, raconte):
    allure = lambda: next(r for r in client.get("/api/recaps").json() if r["id"] == raconte)["allure"]
    assert allure() is None
    v = creer(client, raconte).json()["id"]
    porte = client.get(f"/api/visuels/{v}").json()["marque"]
    assert allure() == {"roles": porte["roles"], "reglages": porte["reglages"]}


class FauxOnglet:
    eprouvees: ClassVar[list[str]] = []

    def __init__(self, *_):
        self.vues = 0

    def calculer(self, expression, _delai=60):
        if "eprouver" in expression:
            self.eprouvees.append(expression)
        connues = {"recap.duree": 1000, "recap.remplacees": [], "recap.surMesure()": [1, 2, 3]}
        return connues[expression] if expression in connues else 0 if "aller" in expression else True

    def image(self):
        self.vues += 1
        sortie = io.BytesIO()
        Image.new("RGB", (108, 192), "red").save(sortie, "JPEG")
        return sortie.getvalue()

    def fermer(self):
        pass


def test_video(client, raconte, monkeypatch, tmp_path):
    monkeypatch.setattr(films, "navigateur", lambda: None)
    v = creer(client, raconte, musique="app:coin-du-feu").json()["id"]
    assert client.post(f"/api/visuels/{v}/film").status_code == 409
    monkeypatch.setattr(films, "navigateur", lambda: "navigateur")
    monkeypatch.setattr(films, "_Onglet", FauxOnglet)
    assert client.post(f"/api/visuels/{v}/film").status_code == 202
    client.app.state.films.attendre()
    assert client.get(f"/api/visuels/{v}").json()["film"]["etat"] == "pret"
    assert sorted(FauxOnglet.eprouvees) == [f"recap.eprouver({n})" for n in (1, 2, 3)]  # chaque scène sur mesure, une fois
    assert client.get(f"/api/visuels/{v}/film").content[4:8] == b"ftyp"
    client.delete(f"/api/recaps/{raconte}")
    assert not list((tmp_path / "films").iterdir()), "la vidéo part avec le récap"


def test_images_qui_ne_bougent_pas_resservies():
    onglet = FauxOnglet()
    assert len(films._lot(onglet, 0, 30, lambda: True)) == 30 and onglet.vues == 1
