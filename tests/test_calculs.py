from datetime import datetime, timedelta

import pytest

from recap.domaines.recaps import calculs
from recap.domaines.recaps.calculs import Cle, Matiere, fisher

KARIM, ANNA, LEA = 1, 2, 3


class Album:
    """Écrit des photos et des liens directement dans la base."""

    def __init__(self, c):
        self.c, self.minute = c, 0
        c.executemany("INSERT INTO personne(id, prenom) VALUES (?, ?)", [(KARIM, "Karim"), (ANNA, "Anna"), (LEA, "Léa")])
        c.executemany("INSERT INTO participation VALUES (1, ?)", [(KARIM,), (ANNA,), (LEA,)])

    def photo(self, liens: dict, scene=(), minutes=10, date=True) -> int:
        """liens : {personne: ["sourit", ("est_a_cote_de", ANNA)]}. Dix minutes par défaut : un moment à elle seule."""
        self.minute += minutes
        pris = (datetime(2026, 6, 14, 9) + timedelta(minutes=self.minute)).strftime("%Y-%m-%dT%H:%M:%SZ") if date else None
        f = self.c.execute("INSERT INTO fichier(evenement_id, chemin, mime_type, taille, empreinte, pris_le) VALUES (1, 'x', 'image/jpeg', 1, ?, ?)",
                           (f"h{self.c.execute('SELECT COUNT(*) FROM fichier').fetchone()[0]}", pris)).lastrowid
        x = self.c.execute("INSERT INTO extrait(fichier_id, type) VALUES (?, 'image')", (f,)).lastrowid
        a = {p: self.c.execute("INSERT INTO apparition(extrait_id, personne_id) VALUES (?, ?)", (x, p)).lastrowid for p in liens}
        for p, siens in liens.items():
            for li in siens:
                type_, autre = li if isinstance(li, tuple) else (li, None)
                self.c.execute("INSERT INTO lien(type_lien_id, extrait_id, apparition_id, autre_apparition_id) VALUES (?, ?, ?, ?)",
                               (type_, x, a[p], a.get(autre)))
        for type_ in scene:
            self.c.execute("INSERT INTO lien(type_lien_id, extrait_id) VALUES (?, ?)", (type_, x))
        return x


@pytest.fixture
def album(bdd):
    return Album(bdd)


def trouver(constats, type_, lien):
    return next((k for k in constats if (k.type, k.lien) == (type_, lien)), None)


def test_fisher_retrouve_les_exemples_du_document():
    assert round(fisher(6, 0, 4, 10), 3) == 0.005
    assert round(fisher(2, 0, 8, 10), 2) == 0.24
    assert fisher(0, 6, 10, 4) == pytest.approx(fisher(6, 0, 4, 10))
    assert fisher(3, 3, 0, 0) == 1


def exemple(album):
    """Karim est visible 20 fois et sourit 10 fois : 6 sur 6 à côté d'Anna, 4 sur 14 sans elle."""
    for _ in range(6):
        album.photo({KARIM: ["sourit", ("est_a_cote_de", ANNA)], ANNA: ["a_le_visage_neutre", ("est_a_cote_de", KARIM)]})
    for i in range(14):
        album.photo({KARIM: ["sourit" if i < 4 else "a_le_visage_neutre"]})


def test_association(album):
    exemple(album)
    k = trouver(Matiere(album.c, [1]).constats(KARIM), "association", "sourit")
    assert k.en_json() | {"id": ""} == {
        "id": "", "type": "association", "personne": "p1", "lien": "sourit",
        "contexte": {"lien": "est_a_cote_de", "autre": "p2"}, "dans": {"oui": 6, "total": 6},
        "hors": {"oui": 4, "total": 14}, "photos": {"oui": 6, "total": 6}, "hasard": 0.0054, "force": "solide"}
    assert len(k.liens) == len(k.extraits) == 6


def test_une_rafale_est_un_seul_moment(album):
    for _ in range(9):
        album.photo({KARIM: ["mange"]}, minutes=1)
    for _ in range(2):
        album.photo({KARIM: ["sourit"]}, date=False)
    m = Matiere(album.c, [1])
    assert [len(x.extraits) for x in m.moments if x.date] == [6, 3]  # plus de 5 minutes : un nouveau moment
    assert len(m.moments) == 4


def test_serie_le_plus_frequent_et_egalite_ecartee(album):
    for lien in ("sourit", "sourit", "a_le_visage_neutre"):
        album.photo({KARIM: [lien]}, minutes=1)
    for lien in ("sourit", "a_le_visage_neutre"):
        album.photo({KARIM: [lien]}, minutes=30 if lien == "sourit" else 1)
    album.photo({KARIM: ["a_le_visage_cache"]})
    s = Matiere(album.c, [1]).suivis[KARIM][Cle("sourit")]
    assert (len(s.oui), len(s.total)) == (1, 1)


def test_habitude_exception_et_banalites(album):
    for i in range(10):
        album.photo({KARIM: ["est_debout", "mange", *(["danse"] if i == 3 else [])]})
    constats = Matiere(album.c, [1]).constats(KARIM)
    assert {(k.type, k.lien, k.dans) for k in constats} == {("habitude", "mange", (10, 10)), ("exception", "danse", (1, 10))}
    assert all(k.force == "exact" for k in constats)


def test_ecart_au_groupe_dans_les_deux_sens(album):
    for _ in range(8):
        album.photo({KARIM: ["a_le_visage_neutre"], ANNA: ["sourit"], LEA: ["sourit"]})
    m = Matiere(album.c, [1])
    k = trouver(m.constats(KARIM), "ecart_au_groupe", "sourit")
    assert (k.dans, k.hors, k.contexte) == ((0, 8), (16, 16), {"groupe": True})
    assert trouver(m.constats(ANNA), "ecart_au_groupe", "sourit") is None  # à égalité avec Léa


def test_evolution(album):
    for i in range(12):
        album.photo({KARIM: ["sourit" if i >= 6 else "a_le_visage_neutre"]})
    k = trouver(Matiere(album.c, [1]).constats(KARIM), "evolution", "sourit")
    assert (k.dans, k.hors) == ((6, 6), (0, 6))


def test_duo_remplace_l_association(album):
    for avec, lien in [(ANNA, "rit")] * 6 + [(LEA, "a_le_visage_neutre")] * 6:
        album.photo({KARIM: [lien, ("est_a_cote_de", avec)], avec: [("est_a_cote_de", KARIM)]})
    constats = Matiere(album.c, [1]).constats(KARIM)
    assert trouver(constats, "duo", "rit").contexte == {"lien": "est_a_cote_de", "autre": "p2"}
    assert not [k for k in constats if k.type == "association" and k.lien == "rit" and k.contexte.get("autre") == "p2"]


def test_un_lien_incertain_ecarte_le_moment(album):
    for _ in range(6):
        album.photo({KARIM: ["mange"]})
    x = album.photo({KARIM: ["est_debout"]})
    album.c.execute("INSERT INTO moteur(id, nom, genre) VALUES (90, 'Essai', 'local')")
    album.c.execute("INSERT INTO session(id, type, moteur_id) VALUES (1, 'lier', 90)")
    avant = Matiere(album.c, [1]).suivis[KARIM][Cle("mange")]
    album.c.execute("INSERT INTO lien(type_lien_id, extrait_id, apparition_id, session_id) SELECT 'mange', extrait_id, id, 1 FROM apparition WHERE extrait_id = ?", (x,))
    apres = Matiere(album.c, [1]).suivis[KARIM][Cle("mange")]
    assert (len(avant.total), len(apres.total)) == (7, 6)


def test_croiser(album):
    exemple(album)
    m = Matiere(album.c, [1])
    k = m.croiser(KARIM, "sourit", {"lien": "est_a_cote_de", "autre": "p2"})
    assert (k.dans, k.hors, k.force) == ((6, 6), (4, 14), "solide")
    assert m.croiser(KARIM, "sourit", {"groupe": True}).hors == (0, 6)
    assert m.croiser(KARIM, "sourit", {"periode": "debut"}).type == "evolution"
    for lien, contexte in [("vole", {"groupe": True}), ("sourit", {"lien": "danse"}), ("sourit", {}), ("sourit", {"evenement": "ev9"})]:
        with pytest.raises(calculs.DemandeRefusee):
            m.croiser(KARIM, lien, contexte)
    with pytest.raises(calculs.DemandeRefusee):
        m.croiser(LEA, "sourit", {"groupe": True})


def test_les_textes_se_reprennent_tels_quels(client, bdd):
    for prenom in ("Karim", "Léa"):
        client.post("/api/evenements/1/participants", json={"prenom": prenom})
    client.post("/api/evenements/1/anecdotes", json={"texte": "Karim gardait les clés.", "personnes": [1]})
    client.post("/api/personnes/2/anecdotes", json={"texte": "Léa chante."})
    client.post("/api/extraits/1/liens", json={"type": "a_pour_role", "personne": 1, "texte": "gardien des clés"})
    client.post("/api/extraits/2/liens", json={"type": "a_fait", "personne": 2, "texte": "chante"})
    client.post("/api/extraits/1/liens", json={"type": "rapporte_un_imprevu", "texte": "clés perdues"})
    m = Matiere(bdd, [1])
    assert [(k.lien, k.texte, k.force) for k in m.constats(1)] == [("a_pour_role", "gardien des clés", "exact")]
    assert [k.texte for k in m.constats(2)] == ["chante"]
    assert [k.texte for k in m.constats_du_groupe()] == ["clés perdues"]
