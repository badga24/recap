import pytest

from recap.communs import masque

KARIM, LEA, ANNA, ROSE, KARIM_B = 1, 2, 3, 4, 5


@pytest.fixture
def groupe(bdd):
    bdd.executemany("INSERT INTO personne(id, prenom, nom) VALUES (?, ?, ?)", [
        (KARIM, "Karim", None), (LEA, "Léa", "Martin"), (ANNA, "Anna", None), (ROSE, "Rose", None), (KARIM_B, "Karim", "Bako")])
    bdd.execute("INSERT INTO alias VALUES (?, 'Lili la terrible')", (LEA,))
    return bdd


@pytest.mark.parametrize("texte, attendu", [
    ("LEA et Lili  la terrible", "{p2} et {p2}"), ("Léa Martin arrive", "{p2} arrive"),
    ("d'Anna, Annabelle", "d'{p3}, Annabelle"), ("Rose offre une rose", "{p4} offre une rose"),
    ("Le\u0301a (décomposé)", "{p2} (décomposé)"), ("Karim Bako chante", "{p5} chante"), ("rien", "rien")])
def test_cacher(groupe, texte, attendu):
    assert masque.Masque(groupe).cacher(texte) == attendu


def test_deux_personnes_du_meme_prenom(groupe):
    assert masque.Masque(groupe).cacher("karim rit") == "quelqu'un rit"  # masqué, sans accuser le mauvais
    assert masque.Masque(groupe).cacher("Karim rit", [KARIM]) == "{p1} rit"
    assert masque.Masque(groupe, [KARIM_B]).cacher("Karim rit") == "{p5} rit"
    noms = masque.prenoms(groupe)
    assert (noms[KARIM], noms[KARIM_B], noms[LEA]) == ("Karim", "Karim B.", "Léa")


def test_noms_en_clair(groupe):
    m = masque.Masque(groupe)
    assert m.noms_en_clair("{p1} et Léa") == ["Léa"] and m.noms_en_clair("{p1} et {p2}") == []


@pytest.mark.parametrize("texte, attendu", [
    ("les clés de {p3}", "les clés d'Anna"), ("les clés d'{p1}", "les clés de Karim"),
    ("Lorsque {p3} rit", "Lorsqu'Anna rit"), ("plus que {p1}", "plus que Karim"),
    ("à côté de {p6}", "à côté d'Hélène"), ("de {p7}", "de Hamza"), ("de {p8}", "de Yanis"), ("de {p99}", "de quelqu'un")])
def test_montrer_corrige_l_elision(texte, attendu):
    noms = {1: "Karim", 3: "Anna", 6: "Hélène", 7: "Hamza", 8: "Yanis"}
    assert masque.montrer(texte, noms) == attendu


def test_sans_personne(bdd):
    assert masque.Masque(bdd).cacher("Karim rit") == "Karim rit"
