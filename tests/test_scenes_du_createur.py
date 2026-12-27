"""Les scènes du créateur : demandées à une IA, retouchées, gardées, puis montrées dans ses récaps."""
import json

import pytest
from conftest import KARIM
from test_connexions import relier
from test_scenes import ouvrir  # noqa: F401
from test_visuels import ROLES, creer, donnees_de, raconte  # noqa: F401

from recap.domaines.visuels import ecriture, essai, films
from recap.moteurs import ErreurMoteur

VOULUE = "Une boule à facettes, pour Karim"


def code(nom="Boule", photos="1", phrase="Les photos tournent."):
    return f"""<!--
{nom}
{phrase}
Technique : une lumière qui tourne
Photos : {photos}
-->
<div data-photo="1"></div>
<div data-texte data-taille="9"></div>
<style>
  .photo {{ position: absolute; inset: 0 0 26%; }}
  .photo img {{ animation: approcher 12s linear both; }}
  @keyframes approcher {{ to {{ transform: scale(1.2); }} }}
  [data-texte] {{ position: absolute; inset: 78% 7% 5%; }}
</style>"""


def rendue(scene=None, **reste):
    return lambda d: {"contrat": "scene/1", "session": d["session"], "scene": scene or code(**reste)}


BON, DOUTE = {"essai": "bon", "erreurs": [], "essais": []}, {"essai": "à corriger", "erreurs": [], "essais": [{"texte": "long", "photos": 1, "remarques": ["Trop pâle."]}]}
FAUTE = {"essai": "à corriger", "erreurs": [{"message": "x is not defined", "ligne": 12, "code": "x()"}], "essais": []}


@pytest.fixture
def bilans(monkeypatch):
    """Ce que l'essai dira, dans l'ordre ; ensuite, tout va bien. Le vrai essai a ses tests dans test_essai.py."""
    prevus = []
    monkeypatch.setattr(essai, "essayer", lambda _: (prevus.pop(0) if prevus else BON, []))
    return prevus


def demander(client, chemin="scenes", voulue=VOULUE, moteur=5):
    r = client.post(f"/api/{chemin}", json={"voulue": voulue, "moteur_id": moteur})
    if r.status_code == 201:
        client.app.state.ouvriers.attendre(r.json()["session"], 20)
    return r


def session(client, id_) -> dict:
    return next(s for s in client.get("/api/sessions").json() if s["id"] == id_)


def gardee(client, conteur, **reste) -> int:
    conteur.prevues = [rendue(**reste)]
    demander(client)
    [v] = client.get("/api/scenes").json()[0]["versions"]
    assert client.put(f"/api/scenes/{v['id']}/gardee").status_code == 204
    return v["id"]


def test_demander_retoucher_garder(client, recap, conteur, bilans):
    conteur.appels.clear()
    conteur.prevues = [rendue(nom="La boule de {p1}")]
    s = demander(client).json()["session"]
    [appel] = conteur.appels  # une seule demande, même si plusieurs fils avancent
    assert "Karim" not in appel.texte and "{p1}" in appel.demande["voulue"]
    assert "data-photo" in appel.consignes and "### Manège" in appel.consignes  # le mode d'emploi et les exemples
    assert session(client, s)["etat"] == "terminee"
    [scene] = client.get("/api/scenes").json()
    [v1] = scene["versions"]
    assert (v1["nom"], v1["voulue"], v1["photos"], v1["gardee"], v1["doute"]) == ("La boule de Karim", VOULUE, [1, 1], False, False)

    conteur.prevues = [rendue(phrase="Elles tournent lentement.")]
    s = demander(client, f"scenes/{v1['id']}/retouches", "Plus lent").json()["session"]
    d = conteur.appels[-1].demande
    assert d["retouche"] == "Plus lent" and "{p1}" in d["voulue"] and d["scene_a_retoucher"].startswith("<!--\nLa boule de {p1}")
    assert session(client, s)["scene_id"] == scene["id"]
    [scene] = client.get("/api/scenes").json()  # une version de plus, pas une scène de plus
    v2 = scene["versions"][1]
    assert v2["voulue"] == "Plus lent"

    for v in (v1, v2):  # une seule version sert aux récaps
        client.put(f"/api/scenes/{v['id']}/gardee")
        assert [x["id"] for x in client.get("/api/scenes").json()[0]["versions"] if x["gardee"]] == [v["id"]]
    assert client.delete(f"/api/scenes/{v2['id']}").status_code == 204 and client.get("/api/scenes").json() == []
    assert demander(client, f"scenes/{v2['id']}/retouches").status_code == 404 and demander(client, voulue=" ").status_code == 422


def test_une_remarque_se_corrige_une_seule_fois(client, conteur, bilans):
    bilans += [DOUTE, DOUTE]
    a_corriger = []
    conteur.prevues = [rendue(nom="Un"), lambda d: a_corriger.append(d["scene_a_corriger"]) or rendue(nom="Deux")(d), rendue(nom="Trois")]
    demander(client)
    _, second = conteur.appels  # et pas de troisième
    assert "Trop pâle" in second.texte and "\nUn\n" in a_corriger[0]
    assert client.get("/api/scenes").json()[0]["versions"][0]["doute"]
    # La retouche suivante sait ce qui restait à corriger.
    demander(client, "scenes/1/retouches", "Plus grand")
    assert "Trop pâle" in conteur.appels[-1].demande["remarques"][0]


@pytest.mark.parametrize("suite", ["erreur", "panne"])
def test_une_scene_qui_marche_n_est_pas_perdue(client, conteur, bilans, suite):
    """Sa correction échoue : on garde celle qui se jouait."""
    bilans += [DOUTE, FAUTE]
    conteur.prevues = [rendue(nom="Un"), rendue(nom="Deux") if suite == "erreur" else ErreurMoteur("Limite atteinte")]
    demander(client)
    [v] = client.get("/api/scenes").json()[0]["versions"]
    assert v["nom"] == "Un" and v["doute"]


def test_une_scene_ratee(client, conteur, bilans):
    bilans += [FAUTE] * 3
    conteur.prevues = [rendue()] * 3
    s = demander(client).json()["session"]
    assert "x is not defined (ligne 12 : x())" in conteur.appels[1].texte
    assert session(client, s)["etat"] == "pause" and "pas réussi" in session(client, s)["erreur"] and client.get("/api/scenes").json() == []
    conteur.prevues = [rendue()]
    client.post(f"/api/sessions/{s}/reprendre")
    client.app.state.ouvriers.attendre(s, 20)
    assert session(client, s)["etat"] == "terminee" and len(client.get("/api/scenes").json()) == 1


def test_sans_fiche_ou_sans_navigateur(client, conteur, monkeypatch):
    monkeypatch.setattr(films, "navigateur", lambda: None)
    conteur.prevues = [rendue("<p>Rien</p>"), rendue()]
    demander(client)
    assert "il faut un nom" in conteur.appels[1].texte
    assert client.get("/api/scenes").json()[0]["versions"][0]["doute"]  # acceptée, sans avoir été essayée


# ---- Dans un récap ----

def une_scene(v: dict) -> dict:
    return {k: v["scenes"][0][k] for k in ("id", "images", "duree_ms", "entree")}


def test_choisie_a_la_main_puis_supprimee(client, raconte, conteur, bilans):  # noqa: F811
    id_ = gardee(client, conteur)
    v = client.get(f"/api/visuels/{creer(client, raconte).json()['id']}").json()
    [(modele, nom)] = v["sur_mesure"].items()
    assert nom == "Boule" and modele in v["scenes"][0]["modeles"] and v["bornes"][modele] == [1, 1]
    r = client.post(f"/api/visuels/{v['id']}/corrections", json=[{**une_scene(v), "images": v["images"][:1], "modele": modele}])
    assert r.status_code == 201
    adresse = f"/api/visuels/{r.json()['id']}"
    [scene] = [s for s in donnees_de(client.get(adresse + "/page").text)["scenes"] if s["modele"] == "sur_mesure"]
    assert "approcher" in scene["code"]["css"] and scene["champs"]["texte"] and scene["repli"]["modele"] != "sur_mesure"

    client.delete(f"/api/scenes/{id_}")
    assert client.get(adresse).json()["sur_mesure"] == {modele: "Boule"}  # ce visuel a sa copie
    assert "approcher" in client.get(adresse + "/page").text
    assert client.get(f"/api/visuels/{v['id']}").json()["sur_mesure"] == {}  # celui d'avant ne la montrait pas
    # Quitter la scène rend sa copie inutile.
    r = client.post(f"{adresse}/corrections", json=[{**une_scene(v), "images": v["images"][:1], "modele": "photo"}])
    assert client.get(f"/api/visuels/{r.json()['id']}").json()["sur_mesure"] == {}


def test_choisie_par_l_ia(client, raconte, conteur, bilans):  # noqa: F811
    gardee(client, conteur, phrase="On reconnaît Karim dans chaque facette.")

    def en_scene(d):
        modele = d["modeles"][-1]
        assert modele["id"].startswith("scene-") and modele["montre"] == "Boule. On reconnaît {p1} dans chaque facette." and "code" not in modele
        return {"contrat": "mettre_en_scene/1", "creation": d["creation"], "scenes": [
            {"id": s["id"], "modele": modele["id"], "champs": {"texte": s["texte"]}, "images": [d["images"][0]["id"]], "duree_ms": 5000, "entree": "fondu", "decor": None}
            for s in d["scenes"]]}

    conteur.prevues = [en_scene]
    s = creer(client, raconte, moteur_id=5).json()["session"]
    client.app.state.ouvriers.attendre(s, 20)
    assert conteur.appels[-1].schema["properties"]["scenes"]["items"]["properties"]["modele"]["enum"][-1].startswith("scene-")
    recap_ = client.get(f"/api/recaps/{raconte}").json()
    [visuel] = [v for h in recap_["histoires"] if h["personne_id"] == KARIM for v in h["visuels"]]
    assert [s["modele"] for s in donnees_de(client.get(f"/api/visuels/{visuel['id']}/page").text)["scenes"]][1:] == ["sur_mesure"] * 2


# ---- Regarder ----

def regarder(client, id_, **x):
    return client.post(f"/api/scenes/{id_}/apercu", json={"reglages": {"mouvement": "aucun"}, "roles": ROLES} | x)


def test_l_apercu_prend_ses_photos_et_ses_mots(client, raconte, conteur, bilans):  # noqa: F811
    id_ = gardee(client, conteur)
    vues = [donnees_de(regarder(client, id_, tirage=n).text) for n in range(2)]
    [scene] = vues[0]["scenes"]
    assert "Une histoire simple" in scene["champs"]["texte"] and scene["champs"]["texte"] != vues[1]["scenes"][0]["champs"]["texte"]
    assert len(scene["images"]) == 1 and vues[0]["marque"]["reglages"]["mouvement"] == "discret"
    assert regarder(client, 99).status_code == 404 and regarder(client, id_, roles={"fond": "red"}).status_code == 422


def test_l_apercu_sans_histoire_ni_photo(client, conteur, bilans):
    id_ = gardee(client, conteur, photos="2 à 3")
    [scene] = donnees_de(regarder(client, id_).text)["scenes"]
    assert len(scene["images"]) == 2 and scene["champs"]["texte"].startswith("Toujours en retard")


# ---- Par une IA reliée ----

def test_par_une_ia_reliee(client, bilans):
    ia, moteur, _ = relier(client)
    s = demander(client, moteur=moteur).json()["session"]
    assert "commencer_scene" in ia("voir_session", session=s)["sessions"][0]["que_faire"]
    d = ia("commencer_scene", session=s)
    assert d["contrat"] == "scene/1" and "boule" in d["voulue"]
    bilans += [FAUTE, DOUTE]
    assert "que_faire" in ia("rendre_scene", **rendue()(d))
    assert ia("rendre_scene", **rendue()(d))["accepte"]  # elle a vu les images : une remarque ne la refuse pas
    assert client.get("/api/scenes").json()[0]["versions"][0]["doute"] and session(client, s)["etat"] == "terminee"
    ia("rendre_scene", **rendue()(d))
    assert ia.erreur  # déjà rendue


# ---- Pour de vrai ----

def test_elle_se_joue(client, raconte, conteur, ouvrir):  # noqa: F811
    """Le vrai essai, puis la page que filme la vidéo."""
    if not films.navigateur():
        pytest.skip("Il faut un navigateur.")
    id_ = gardee(client, conteur)
    assert not client.get("/api/scenes").json()[0]["versions"][0]["doute"]
    onglet = ouvrir(regarder(client, id_).text.replace('"export": false', '"export": true'))
    assert onglet.calculer("recap.surMesure()") == [0] and onglet.calculer("recap.remplacees") == []
    # Bloquée en route : un modèle de l'app prend sa place, avec les mêmes photos.
    onglet.calculer("recap.remplacer(0)")
    assert onglet.calculer("document.querySelectorAll('.modele-photo img').length") >= 1


def test_une_base_d_avant(tmp_path):
    from recap.socle import base
    p = tmp_path / "vieille.db"
    base.preparer(p)
    c = base.connecter(p)
    c.execute("DROP TABLE scene")
    base.preparer(p)
    assert c.execute("SELECT COUNT(*) FROM scene").fetchone()[0] == 0
    c.close()


def test_les_consignes_d_une_ia_reliee_renvoient_a_ses_outils():
    assert "essayer_scene" in ecriture.consignes(reliee=True) and "###" not in ecriture.consignes(reliee=True)
    assert json.dumps(ecriture.SCHEMA)
