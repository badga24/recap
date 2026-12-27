"""Les exemples de scènes livrés avec l'app."""
import pytest

from recap.domaines.visuels import exemples, page


def test_chaque_exemple_a_sa_fiche():
    lus = exemples.lister()
    assert {e["id"] for e in lus} == {"photo", "affiche", "crayon", "manege", "mosaique", "polaroids", "lampe", "eclats"}
    assert lus[0]["id"] == "photo", "le plus simple d'abord"
    assert len({e["technique"] for e in lus}) == len({e["nom"] for e in lus}) == len(lus)
    for e in lus:
        assert 0 <= e["photos"][0] <= e["photos"][1] <= 9 and page.lire_scene(e["code"])["css"]
    assert {e["id"]: e["photos"] for e in lus}["polaroids"] == [3, 9]


@pytest.mark.parametrize("code", ["<p>Sans fiche</p>", "<!--\nNom\nPhrase\nPhotos : 1\n-->\n", "<!--\nNom\nPhrase\nTechnique : x\nPhotos : beaucoup\n-->\n"])
def test_une_fiche_incomplete_se_voit(code):
    with pytest.raises(ValueError, match="essai.html"):
        exemples.lire_fiche("essai", code)
