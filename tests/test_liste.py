"""La liste de ce que l'app repère : renommer, écarter, remplacer par sa version, ranger les siens dans un groupe."""
from conftest import KARIM, raconter
from test_sessions import CLAUDE, VISAGES, FauxVisages, analyse, lancer, modele, photos  # noqa: F401
from test_sur_mesure import FICHE, ajouter, nommer

from recap.domaines.recaps import calculs
from recap.socle import base

SIENNE = {"libelle": "danse", "regle": "Seulement sur une piste. Précise avec qui.", "groupe": "activites", "remplace": "danse"}


def choisir(client, id_, **x):
    return client.put(f"/api/liste-des-liens/{id_}", json=x)


def liste(client):
    return {f["id"]: {t["id"]: t for t in f["types"]} for f in client.get("/api/liste-des-liens").json()}


def a_relever(client):
    return {t["id"]: t["libelle"] for f in client.get("/api/familles").json() for t in f["types"]}


def demandes(appel):
    return {t["id"] for t in appel.demande["liens_possibles"]}


def danser(appel):
    return {"contrat": "lier/1", "tache": appel.demande["tache"], "liens": [
        {"lien": "danse", "personne": p["id"]} for p in appel.demande["personnes"][:1] if "danse" in demandes(appel)]}


def test_toute_la_liste_groupe_par_groupe(client):
    lue = liste(client)
    assert list(lue) == ["positions", "expressions", "postures", "activites", "relations", "scene", "textes"]
    assert sum(map(len, lue.values())) == 58
    assert lue["activites"]["danse"] == {"id": "danse", "libelle": "danse", "livre": "danse", "ecarte": False, "fixe": False, "concerne": "personne", "precise": "rien"}
    assert {t["id"] for f in lue.values() for t in f.values() if t["fixe"]} == {*lue["positions"], "est_flou", "a_le_visage_cache", "a_dit", "est_cite"}


def test_ses_choix_restent_apres_une_mise_a_jour(client, tmp_path):
    assert choisir(client, "danse", libelle="se déhanche").status_code == 204
    assert choisir(client, "mange", ecarte=True).status_code == 204
    base.preparer(tmp_path / "recap.db")
    lue = liste(client)["activites"]
    assert (lue["danse"]["libelle"], lue["danse"]["livre"], lue["mange"]["ecarte"]) == ("se déhanche", "danse", True)
    assert a_relever(client)["danse"] == "se déhanche" and "mange" not in a_relever(client)


def test_revenir_a_la_version_livree(client, bdd):
    lire = lambda: [tuple(t) for t in bdd.execute("SELECT * FROM type_lien ORDER BY id")]
    avant, vue = lire(), client.get("/api/liste-des-liens").json()
    choisir(client, "danse", libelle="se déhanche", ecarte=True)
    choisir(client, "danse")
    sienne = ajouter(client, **SIENNE)
    client.delete(f"/api/liens-sur-mesure/{sienne}")
    assert client.get("/api/liste-des-liens").json() == vue and [t for t in lire() if t[0] != sienne] == avant


def test_noms_refuses(client):
    ajouter(client)
    assert choisir(client, "danse", libelle="Rit").status_code == 422
    assert choisir(client, "danse", libelle="porte un déguisement").status_code == 422
    assert choisir(client, "danse", libelle="x" * 61).status_code == 422
    assert choisir(client, "perso_1", ecarte=True).status_code == 404 and choisir(client, "rien", ecarte=True).status_code == 404
    choisir(client, "rit", ecarte=True)
    assert choisir(client, "danse", libelle="rit").status_code == 204  # un lien écarté laisse son nom...
    assert choisir(client, "rit").status_code == 422  # ... et ne revient pas tant qu'il est pris


def test_un_nom_change_ne_part_pas_vers_le_modele_qui_regarde(client, photos, modele):  # noqa: F811
    choisir(client, "danse", libelle="danse comme Karim")
    modele._repondre = danser
    lancer(client, ["activites"])
    nommer(client)
    assert {t["libelle"] for t in modele.appels[0].demande["liens_possibles"] if t["id"] == "danse"} == {"danse"}
    assert {li["libelle"] for li in client.get("/api/evenements/1/relecture").json()} == {"danse comme Karim"}


def test_un_lien_ecarte_n_est_plus_cherche_ni_montre(client, photos, modele):  # noqa: F811
    modele._repondre = danser
    lancer(client, ["activites"])
    nommer(client)
    assert client.get("/api/evenements/1/relecture").json()
    choisir(client, "danse", ecarte=True)
    assert client.get("/api/evenements/1/relecture").json() == []
    assert client.post("/api/extraits/1/liens", json={"type": "danse", "personne": 1}).status_code == 422
    choisir(client, "danse")
    assert client.get("/api/evenements/1/relecture").json()  # rien n'a été effacé


def test_ecarte_pendant_une_analyse_puis_revenu(client, photos, modele, bdd):  # noqa: F811
    """Les photos vues sans lui ne comptent pas dans ses totaux : dire « jamais » serait faux."""
    choisir(client, "danse", ecarte=True)
    modele._repondre = danser
    lancer(client, ["activites"])
    nommer(client)
    assert all("danse" not in demandes(a) and "mange" in demandes(a) for a in modele.appels)
    choisir(client, "danse")
    m = calculs.Matiere(bdd, [1])
    cherche = lambda t: len(m._cherche(m.types[t]))
    assert (cherche("danse"), cherche("mange")) == (0, 4)


def test_ecarte_apres_l_analyse_puis_revenu(client, photos, modele, bdd):  # noqa: F811
    lancer(client, ["activites"])
    choisir(client, "danse", ecarte=True)
    karim = client.post("/api/evenements/1/participants", json={"prenom": "Karim"}).json()["id"]
    client.post("/api/extraits/1/liens", json={"type": "cuisine", "personne": karim})  # à la main, sans voir « danse »
    choisir(client, "danse")
    m = calculs.Matiere(bdd, [1])
    assert len(m._cherche(m.types["danse"])) == 4  # il avait bien été cherché partout


def test_un_membre_ecarte_compte_encore_dans_sa_serie(client, conteur, recap, bdd):
    """Karim sourit sur 6 photos, et a le visage neutre sur 6 autres. Sans le neutre, il sourirait « toujours »."""
    choisir(client, "a_le_visage_neutre", ecarte=True)
    raconter(client, recap)
    d = conteur.appels[-1].demande
    assert not any("neutre" in str(k) for k in (d["constats"], d["liens_a_croiser"], d["images"]))
    sourit = calculs.Matiere(bdd, [1]).suivis[KARIM][calculs.Cle("sourit")]
    assert (len(sourit.oui), len(sourit.total)) == (6, 12)


def test_l_histoire_recoit_ses_mots(client, conteur, recap):
    choisir(client, "sourit", libelle="fait risette à Anna")
    raconter(client, recap)
    d = conteur.appels[-1].demande
    [sens] = d["liens_sur_mesure"]
    assert sens["id"] == "sourit" and sens["sens"].startswith("fait risette à {p") and "Anna" not in conteur.appels[-1].texte


# ---- Sa version d'un lien livré ----

def test_sa_version_prend_la_place(client, photos, modele):  # noqa: F811
    modele._repondre = danser
    lancer(client, ["activites"])
    nommer(client)
    id_ = ajouter(client, **SIENNE)
    lue = liste(client)["activites"]
    assert "danse" not in lue and lue[id_]["livre"] is None
    assert client.get("/api/evenements/1/relecture").json() == []  # l'ancien sens ne se mélange pas au nouveau
    assert analyse(client)[0][id_] == (0, 4) and analyse(client)[0]["activites"] == (4, 4)
    modele.appels.clear()
    lancer(client, [id_])
    assert demandes(modele.appels[0]) == {id_}


def test_sa_version_ne_change_plus_de_place(client):
    id_ = ajouter(client, **SIENNE)
    assert client.post("/api/liens-sur-mesure", json=FICHE | SIENNE | {"libelle": "autre"}).status_code == 404  # déjà remplacé
    assert choisir(client, "danse").status_code == 404
    client.put(f"/api/liens-sur-mesure/{id_}", json=FICHE | SIENNE | {"remplace": None})
    assert client.get("/api/liens-sur-mesure").json()[0]["remplace"] == "danse"


def test_remplacements_refuses(client):
    refus = lambda **x: client.post("/api/liens-sur-mesure", json=FICHE | x).status_code
    assert refus(remplace="est_a_cote_de") == refus(remplace="est_flou") == refus(remplace="danse", source="texte") == 422
    assert refus(remplace="perso_1") == refus(remplace="inconnu") == 404


def test_le_sien_dans_un_groupe(client, photos, modele):  # noqa: F811
    """« jardine », rangé dans Activités, se cherche seul sur les photos déjà analysées."""
    lancer(client, ["activites"])
    id_ = ajouter(client, libelle="jardine", groupe="activites")
    assert id_ in liste(client)["activites"] and a_relever(client)[id_] == "jardine"
    assert analyse(client)[0]["activites"] == (4, 4) and analyse(client)[0][id_] == (0, 4)
    perdu = ajouter(client, libelle="se vante", source="texte", groupe="activites")
    assert perdu in liste(client)["sur_mesure_texte"]
