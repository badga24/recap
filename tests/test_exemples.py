"""Les exemples de scènes livrés avec l'app."""
import re

import pytest
from test_connexions import relier

from recap.domaines.visuels import exemples, page
from recap.socle.chemins import ressource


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


# ---- Pour une IA ----

def test_une_ia_voit_puis_lit_des_exemples(client):
    ia, *_ = relier(client)
    r = ia("voir_exemples")
    assert len(r["exemples"]) == len(exemples.lister()) and "pas de leur idée" in r["que_faire"]
    assert all(set(e) == {"id", "nom", "phrase", "technique", "photos"} for e in r["exemples"]), "le code se demande à part"
    [lu] = ia.contenus("lire_exemple", exemples=["lampe", "affiche"])
    assert lu["text"] == exemples.consignes(["lampe", "affiche"]), "le même texte que pour une IA appelée par l'app"
    assert "recap.toile(zone)" in lu["text"] and "mettreEnPage" in lu["text"] and "Une boucle qui dure" in lu["text"]


def test_un_exemple_inconnu(client):
    ia, *_ = relier(client)
    r = ia.message("tools/call", {"name": "lire_exemple", "arguments": {"exemples": ["volcan"]}}).json()["result"]
    assert r["isError"] and "volcan" in r["content"][0]["text"] and "lampe" in r["content"][0]["text"]


def test_le_mode_d_emploi_dit_tout_de_la_boite_a_outils():
    bac, emploi = (ressource(f"lecteur/{n}").read_text(encoding="utf-8") for n in ("bac-a-sable.js", "scenes/mode-d-emploi.md"))
    rendu = bac[bac.index("return {\n      u, largeur"):].split("\n    };", 1)[0]
    rendu = re.sub(r"\(.*?\)+", "", re.sub(r"\.map\(.*?\}\)\)", "", rendu))  # sans le détail des photos et des phrases
    outils = set(re.findall(r"[{,]\s*(\w+)", rendu))
    assert {"u", "duree", "toile", "cadrer", "phrases", "photos"} <= outils
    assert not {o for o in outils if not re.search(rf"`{o}[`(]", emploi)}
