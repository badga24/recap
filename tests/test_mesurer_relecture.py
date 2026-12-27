"""Le script qui mesure les réponses du créateur, et ce qu'elles ont changé dans liens.md."""
import importlib.util
from pathlib import Path

import pytest
from conftest import ANNA, KARIM, png

CLAUDE = 5


@pytest.fixture
def script():
    lu = importlib.util.spec_from_file_location("mesurer_relecture", Path(__file__).parents[1] / "scripts/mesurer_relecture.py")
    module = importlib.util.module_from_spec(lu)
    lu.loader.exec_module(module)
    return module


@pytest.fixture
def trouver(client, bdd):
    """Karim et Anna sur trois photos. Rend de quoi y ajouter un fait trouvé par un modèle."""
    for prenom in ("Karim", "Anna"):
        client.post("/api/evenements/1/participants", json={"prenom": prenom})
    for n in range(3):
        client.post(f"/api/evenements/1/fichiers?nom={n}.png", content=png((n, 0, 0)))
    session = bdd.execute("INSERT INTO session(type, moteur_id, modele, etat) VALUES ('lier', ?, 'essai-1', 'terminee')", (CLAUDE,)).lastrowid

    def apparition(extrait, personne):
        deja = bdd.execute("SELECT id FROM apparition WHERE extrait_id = ? AND personne_id = ?", (extrait, personne)).fetchone()
        return deja["id"] if deja else bdd.execute(
            "INSERT INTO apparition(extrait_id, personne_id, session_id) VALUES (?, ?, ?)", (extrait, personne, session)).lastrowid

    def ajouter(type_, extrait, personne=KARIM, autre=None, texte=None, confiance=None):
        return bdd.execute(
            """INSERT INTO lien(type_lien_id, extrait_id, apparition_id, autre_apparition_id, texte, confiance, session_id)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (type_, extrait, apparition(extrait, personne), autre and apparition(extrait, autre), texte, confiance, session)).lastrowid
    return ajouter


def test_les_reponses_par_modele_et_par_confiance(client, bdd, trouver, script):
    oui, non, _ = (trouver("danse", x, confiance=c) for x, c in ((1, 0.97), (2, 0.62), (3, 1)))
    trouver("regarde_quelqu_un", 1, autre=ANNA)
    client.put(f"/api/liens/{oui}/confirme")
    client.delete(f"/api/liens/{non}")
    client.post("/api/extraits/1/liens", json={"type": "regarde_l_objectif", "personne": KARIM})  # corrigé dans la même série
    par_modele, par_confiance = script.mesurer(bdd)
    assert par_modele == {("C", "danse", "Claude Code essai-1"): {"confirme": 1, "refuse": 1, "sans_avis": 1},
                          ("C", "regarde_quelqu_un", "Claude Code essai-1"): {"refuse": 1}}
    assert par_confiance == {("C", "danse", "0.95 à 1.00"): {"confirme": 1, "sans_avis": 1}, ("C", "danse", "0.60 à 0.65"): {"refuse": 1},
                             ("C", "regarde_quelqu_un", "non donnée"): {"refuse": 1}}


def test_un_lien_reciproque_ne_fait_qu_une_question(client, bdd, trouver, script):
    trouver("trinque_avec", 1, KARIM, ANNA)
    trouver("trinque_avec", 1, ANNA, KARIM)
    client.put(f"/api/liens/{client.get('/api/evenements/1/relecture').json()[0]['id']}/confirme")
    assert script.mesurer(bdd)[0] == {("C", "trinque_avec", "Claude Code essai-1"): {"confirme": 1}}
    assert script.rythme(bdd) == (1, 0)


def test_les_confirmations_a_la_chaine_se_voient(client, bdd, trouver, script):
    for x, heure in ((1, "10:00:00"), (2, "10:00:01"), (3, "10:00:09")):
        client.put(f"/api/liens/{trouver('danse', x)}/confirme")
        bdd.execute("UPDATE lien SET cree_le = ? WHERE session_id IS NULL AND extrait_id = ?", (f"2026-12-27 {heure}", x))
    assert script.rythme(bdd) == (3, 1)


def test_le_script_affiche_sans_precision_et_sans_rien_changer(trouver, script, tmp_path, capsys):
    trouver("tient", 1, texte="une pancarte")
    script.main(tmp_path / "recap.db")
    sortie = capsys.readouterr().out
    assert "tient" in sortie and "pancarte" not in sortie and "Karim" not in sortie
    with pytest.raises(SystemExit):
        script.main(tmp_path / "absente.db")
    assert not (tmp_path / "absente.db").exists()


def test_tient_sert_sans_question_et_se_retire(client, trouver):
    """Il se voit bien et ne blesse personne. Trinquer avec quelqu'un reste à confirmer."""
    tient = trouver("tient", 1, texte="une pancarte")
    trouver("trinque_avec", 1, KARIM, ANNA)
    vus = lambda: [li["type"] for li in client.get("/api/extraits/1").json()["liens"]]
    assert [li["type"] for li in client.get("/api/evenements/1/relecture").json()] == ["trinque_avec"]
    assert vus() == ["tient"]
    client.delete(f"/api/liens/{tient}")
    assert vus() == []
