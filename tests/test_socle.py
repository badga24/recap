import os
import socket
import subprocess
import sys
import time
import urllib.request
from collections import Counter

import pytest
from fastapi.testclient import TestClient

from recap.entrees.serveur import creer_app
from recap.lancement import recap_repond
from recap.socle import base, catalogue
from recap.socle.chemins import ressource


@pytest.fixture
def types():
    lus = catalogue.lire_types(ressource("liens.md").read_text(encoding="utf-8"))
    return {t.id: t for t in lus}


@pytest.fixture
def client(tmp_path):
    with TestClient(creer_app(tmp_path / "recap.db"), base_url="http://127.0.0.1:8756") as c:
        yield c


def test_catalogue_fidele(types):
    lignes = Counter(t.famille_id for t in types.values())
    assert set(lignes) == set(catalogue.FAMILLES) - {"visages"}
    assert types["sourit"].serie == "expression" and types["sourit"].fiabilite == "A"
    assert types["regarde_l_objectif"].famille_id == "expressions"
    assert types["est_a_cote_de"].precise == "personne" and types["est_a_cote_de"].reciproque
    assert types["porte"].libelle == "porte" and types["porte"].precise == "texte"
    assert types["a_dit"].precise == "texte" and types["a_dit"].famille_id == "textes"
    assert types["se_passe_a"].concerne == "extrait"


def test_catalogue_sans_doublon_ni_serie_partagee():
    lus = catalogue.lire_types(ressource("liens.md").read_text(encoding="utf-8"))
    assert len({t.id for t in lus}) == len(lus)
    familles = {}
    for t in lus:
        if t.serie:
            familles.setdefault(t.serie, set()).add(t.famille_id)
    assert all(len(f) == 1 for f in familles.values())
    connus = {t.id for t in lus}
    assert set(catalogue._FAMILLE_PAR_TYPE) <= connus and catalogue.RECIPROQUES <= connus


def test_relancer_ne_perd_rien(tmp_path):
    chemin = tmp_path / "recap.db"
    base.preparer(chemin)
    c = base.connecter(chemin)
    c.execute("INSERT INTO evenement(nom) VALUES ('Sortie')")
    c.execute("INSERT INTO guide(type, nom, contenu) VALUES ('ton', 'Le mien', 'x')")
    avant = c.execute("SELECT COUNT(*) FROM type_lien").fetchone()[0]
    base.preparer(chemin)
    assert c.execute("SELECT COUNT(*) FROM type_lien WHERE actif = 1").fetchone()[0] == avant
    assert c.execute("SELECT nom FROM evenement").fetchone()[0] == "Sortie"
    assert {n for (n,) in c.execute("SELECT nom FROM guide")} == {
        "Humour", "Chaleureux", "Documentaire animalier", "Album photo", "Affiche", "Soirée", "Le mien"}
    c.close()


def test_une_base_plus_ancienne_recoit_les_tables_ajoutees(tmp_path):
    chemin = tmp_path / "recap.db"
    base.preparer(chemin)
    c = base.connecter(chemin)
    lire = lambda: {n: sql for n, sql in c.execute("SELECT name, sql FROM sqlite_master WHERE type = 'table'")}
    neuve = lire()
    c.executescript("DROP TABLE a_taire; DROP TABLE anecdote_fichier;")
    base.preparer(chemin)
    assert lire() == neuve
    c.close()


def test_base_trop_recente_refusee(tmp_path):
    chemin = tmp_path / "recap.db"
    c = base.connecter(chemin)
    c.execute("PRAGMA user_version = 99")
    c.close()
    with pytest.raises(RuntimeError):
        base.preparer(chemin)


def test_creer_un_evenement(client):
    assert client.get("/api/evenements").json() == []
    assert client.post("/api/evenements", json={"nom": " Sortie ", "debut": "2026-06-14"}).status_code == 201
    [e] = client.get("/api/evenements").json()
    assert (e["nom"], e["debut"], e["nb_fichiers"]) == ("Sortie", "2026-06-14", 0)


@pytest.mark.parametrize("corps", [{"nom": "  "}, {}, {"nom": "x", "debut": "2026-06-14", "fin": "2026-06-13"}])
def test_evenement_invalide(client, corps):
    assert client.post("/api/evenements", json=corps).status_code == 422


def test_un_autre_site_est_refuse(client):
    corps = {"nom": "x"}
    assert client.post("/api/evenements", json=corps, headers={"Origin": "https://exemple.fr"}).status_code == 403
    assert client.post("/api/quitter", headers={"Origin": "null"}).status_code == 403
    assert client.get("/api/etat", headers={"Host": "exemple.fr"}).status_code == 403
    assert client.post("/api/evenements", json=corps, headers={"Origin": "http://127.0.0.1:8756"}).status_code == 201


def attendre(condition, delai=15):
    fin = time.monotonic() + delai
    while time.monotonic() < fin:
        if condition():
            return True
        time.sleep(0.1)
    return False


def test_lancer_deux_fois_puis_quitter(tmp_path):
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    commande = [sys.executable, "-m", "recap", "--sans-navigateur", "--port", str(port)]
    env = {**os.environ, "RECAP_DONNEES": str(tmp_path)}
    premier = subprocess.Popen(commande, env=env)
    try:
        assert attendre(lambda: recap_repond(port))
        assert subprocess.run(commande, env=env, timeout=15).returncode == 0
        assert premier.poll() is None
        urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/api/quitter", method="POST"))
        assert premier.wait(timeout=10) == 0
    finally:
        if premier.poll() is None:
            premier.kill()
    assert (tmp_path / "recap.db").exists()


def test_aucun_fichier_confondu_sous_windows_ou_macos():
    """Recaps.tsx et recaps.ts dans un dossier y sont le même « ./recaps » : l'interface ne se construirait pas."""
    noms = Counter((f.parent, f.stem.lower()) for f in ressource("interface/src").rglob("*.ts*"))
    assert [n for n, combien in noms.items() if combien > 1] == []
