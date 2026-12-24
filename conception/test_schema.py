"""Vérifie schema.sql sur une base en mémoire. Lancer : python3 conception/test_schema.py"""
import sqlite3
import time
import unittest
from pathlib import Path

SCHEMA = (Path(__file__).parent / "schema.sql").read_text(encoding="utf-8")
KARIM, LEA, PAUL = 1, 2, 3
MEDIAPIPE, CLAUDE, CHATGPT = 1, 2, 3


class TestSchema(unittest.TestCase):
    def setUp(self):
        self.c = sqlite3.connect(":memory:")
        self.addCleanup(self.c.close)
        self.c.execute("PRAGMA foreign_keys = ON")
        self.c.executescript(SCHEMA)
        self.c.executescript("""
        INSERT INTO evenement(id, nom) VALUES (1, 'Sortie de juin'), (2, 'Fête de décembre');
        INSERT INTO personne(id, prenom) VALUES (1, 'Karim'), (2, 'Léa'), (3, 'Paul');
        INSERT INTO moteur(id, nom, genre) VALUES (1, 'MediaPipe', 'local'), (2, 'Claude', 'commande'), (3, 'ChatGPT', 'mcp');
        INSERT INTO famille(id, nom, type_extrait) VALUES ('expressions', 'Expressions', 'image'), ('roles', 'Rôles', 'texte');
        INSERT INTO type_lien(id, famille_id, libelle, serie, precise, fiabilite) VALUES
          ('sourit', 'expressions', 'sourit', 'expression', 'rien', 'A'),
          ('rit', 'expressions', 'rit', 'expression', 'rien', 'B'),
          ('visage_neutre', 'expressions', 'a le visage neutre', 'expression', 'rien', 'B'),
          ('debout', 'expressions', 'est debout', 'posture', 'rien', 'A'),
          ('a_cote_de', 'expressions', 'est à côté de', NULL, 'personne', 'B'),
          ('se_passe_a', 'expressions', 'se passe à', NULL, 'texte', 'B'),
          ('danse', 'expressions', 'danse', NULL, 'rien', 'C'),
          ('regarde_qqn', 'expressions', 'regarde quelqu''un', 'regard', 'personne', 'C'),
          ('regarde_objectif', 'expressions', 'regarde l''objectif', 'regard', 'rien', 'B'),
          ('role', 'roles', 'a pour rôle', NULL, 'texte', 'B');
        INSERT INTO grappe(id, personne_id) VALUES (1, 1), (2, 2), (3, 3);
        INSERT INTO recap(id, titre) VALUES (1, 'Notre année');
        INSERT INTO recap_evenement VALUES (1, 1), (1, 2);
        """)

    def q(self, sql, *a):
        return self.c.execute(sql, a).fetchall()

    def ajoute(self, table, **v):
        sql = f"INSERT INTO {table}({','.join(v)}) VALUES ({','.join('?' * len(v))})"
        return self.c.execute(sql, tuple(v.values())).lastrowid

    def refuse(self, sql, *a):
        with self.assertRaises(sqlite3.IntegrityError):
            self.c.execute(sql, a)

    def photo(self, evenement=1):
        n = self.q("SELECT COUNT(*) FROM fichier")[0][0]
        f = self.ajoute("fichier", evenement_id=evenement, chemin="p", mime_type="image/jpeg", taille=1, empreinte=f"h{n}")
        return self.ajoute("extrait", fichier_id=f, type="image")

    def vu(self, extrait, personne):
        return self.ajoute("apparition", extrait_id=extrait, grappe_id=personne)

    def session(self, moteur=MEDIAPIPE, type="lier", **v):
        return self.ajoute("session", type=type, moteur_id=moteur, **v)

    def lien(self, type, extrait, qui=None, autre=None, texte=None, session=None):
        return self.ajoute("lien", type_lien_id=type, extrait_id=extrait, apparition_id=qui,
                           autre_apparition_id=autre, texte=texte, session_id=session)

    def expression(self, extrait):
        return self.q("SELECT type_lien_id FROM lien_retenu WHERE extrait_id = ? AND serie = 'expression'", extrait)

    def creation(self, type="histoire", personne=KARIM, session=None, liens=(), sources=(), choisir=True):
        v = self.q("SELECT IFNULL(MAX(version), 0) + 1 FROM creation WHERE type = ? AND personne_id IS ?", type, personne)[0][0]
        i = self.ajoute("creation", recap_id=1, type=type, personne_id=personne, version=v, session_id=session, contenu="{}")
        for l in liens:
            self.c.execute("INSERT INTO creation_lien SELECT ?, id, cle FROM lien_retenu WHERE id = ?", (i, l))
        for s in sources:
            self.ajoute("creation_source", creation_id=i, source_id=s)
        if choisir:
            self.choisir(i)
        return i

    def choisir(self, i):
        self.c.execute("""UPDATE creation SET choisie = 0 WHERE choisie = 1 AND (type, IFNULL(personne_id, 0)) =
                          (SELECT type, IFNULL(personne_id, 0) FROM creation WHERE id = ?)""", (i,))
        self.c.execute("UPDATE creation SET choisie = 1 WHERE id = ?", (i,))

    def a_revoir(self):
        return {x for (x,) in self.q("SELECT id FROM creation_a_revoir")}

    # ---- liens ----

    def test_une_personne_cumule_ses_liens(self):
        p, s = self.photo(), self.session()
        k, l, m = self.vu(p, KARIM), self.vu(p, LEA), self.vu(p, PAUL)
        self.lien("sourit", p, k, session=s); self.lien("debout", p, k, session=s)
        self.lien("a_cote_de", p, k, l, session=s); self.lien("a_cote_de", p, k, m, session=s)
        self.lien("se_passe_a", p, texte="plage", session=s)
        r = self.q("SELECT type_lien_id, autre_personne_id FROM lien_retenu WHERE personne_id = 1")
        self.assertCountEqual(r, [("sourit", None), ("debout", None), ("a_cote_de", LEA), ("a_cote_de", PAUL)])
        self.assertEqual(self.q("SELECT texte FROM lien_retenu WHERE personne_id IS NULL"), [("plage",)])

    def test_role_dans_un_document(self):
        f = self.ajoute("fichier", evenement_id=1, chemin="r.pdf", mime_type="application/pdf", taille=1, empreinte="d")
        e = self.ajoute("extrait", fichier_id=f, type="texte", texte="Karim, trésorier")
        a = self.ajoute("apparition", extrait_id=e, personne_id=KARIM)
        self.lien("role", e, a, texte="trésorier", session=self.session(CLAUDE))
        self.assertEqual(self.q("SELECT personne_id, texte FROM lien_retenu"), [(KARIM, "trésorier")])

    def test_contradiction_entre_modeles(self):
        p = self.photo(); k = self.vu(p, KARIM)
        s1, s2 = self.session(MEDIAPIPE), self.session(CLAUDE)
        self.lien("sourit", p, k, session=s1); self.lien("rit", p, k, session=s2)
        self.assertEqual(self.expression(p), [("rit",)], "sans préférence : le plus récent")
        self.c.execute("UPDATE famille SET moteur_prefere_id = ? WHERE id = 'expressions'", (MEDIAPIPE,))
        self.assertEqual(self.expression(p), [("sourit",)], "le modèle préféré")
        self.lien("visage_neutre", p, k)
        self.assertEqual(self.expression(p), [("visage_neutre",)], "le créateur")
        self.lien("rit", p, k, session=self.session(MEDIAPIPE))
        self.assertEqual(self.expression(p), [("visage_neutre",)], "le créateur, même après une relance")
        self.assertEqual(self.q("SELECT COUNT(*) FROM lien"), [(4,)], "rien n'est supprimé")

    def test_meme_lien_vu_deux_fois_compte_une_fois(self):
        p = self.photo(); k, l = self.vu(p, KARIM), self.vu(p, LEA)
        for m in (MEDIAPIPE, CLAUDE):
            self.lien("a_cote_de", p, k, l, session=self.session(m))
        self.assertEqual(self.q("SELECT COUNT(*) FROM lien_retenu"), [(1,)])

    def test_meme_personne_detectee_deux_fois(self):
        p, s = self.photo(), self.session()
        for _ in range(2):
            self.lien("sourit", p, self.vu(p, KARIM), session=s)
        self.assertEqual(self.expression(p), [("sourit",)])

    def test_lien_retire_ne_revient_pas(self):
        p = self.photo(); k = self.vu(p, KARIM)
        i = self.lien("sourit", p, k, session=self.session())
        self.c.execute("UPDATE lien SET retire = 1 WHERE id = ?", (i,))
        self.lien("sourit", p, k, session=self.session(CLAUDE))
        self.assertEqual(self.expression(p), [])

    # ---- relecture des liens incertains ----

    def retenus(self):
        return [x for (x,) in self.q("SELECT type_lien_id FROM lien_retenu")]

    def a_relire(self):
        return self.q("SELECT type_lien_id, nb_sessions FROM lien_a_relire")

    def test_lien_incertain_attend_la_relecture(self):
        p = self.photo(); k = self.vu(p, KARIM)
        self.lien("danse", p, k, session=self.session()); self.lien("sourit", p, k, session=self.session())
        self.lien("danse", p, k, session=self.session(CLAUDE))
        self.assertEqual((self.retenus(), self.a_relire()), (["sourit"], [("danse", 2)]))
        self.lien("danse", p, k)
        self.assertCountEqual(self.retenus(), ["sourit", "danse"])
        self.assertEqual(self.a_relire(), [])

    def test_lien_incertain_refuse(self):
        p = self.photo(); k = self.vu(p, KARIM)
        i = self.lien("danse", p, k, session=self.session())
        self.c.execute("UPDATE lien SET retire = 1 WHERE id = ?", (i,))
        self.lien("danse", p, k, session=self.session(CLAUDE))
        self.assertEqual((self.retenus(), self.a_relire()), ([], []))

    def test_lien_incertain_ne_cache_pas_un_lien_sur(self):
        p = self.photo(); k, l = self.vu(p, KARIM), self.vu(p, LEA)
        self.lien("regarde_objectif", p, k, session=self.session())
        self.lien("regarde_qqn", p, k, l, session=self.session(CLAUDE))
        self.assertEqual((self.retenus(), self.a_relire()), (["regarde_objectif"], [("regarde_qqn", 1)]))
        self.lien("regarde_objectif", p, k)
        self.assertEqual(self.a_relire(), [], "le créateur a déjà tranché cette série")

    def test_ecarter_une_session(self):
        p = self.photo(); k = self.vu(p, KARIM)
        s1, s2 = self.session(MEDIAPIPE), self.session(CLAUDE)
        self.lien("sourit", p, k, session=s1); self.lien("rit", p, k, session=s2)
        self.c.execute("UPDATE session SET ecartee = 1 WHERE id = ?", (s2,))
        self.assertEqual(self.expression(p), [("sourit",)])

    def test_nommer_et_corriger_un_visage(self):
        p = self.photo(); g = self.ajoute("grappe", personne_id=None)
        a = self.ajoute("apparition", extrait_id=p, grappe_id=g)
        self.lien("sourit", p, a, session=self.session())
        qui = "SELECT personne_id FROM lien_retenu"
        self.assertEqual(self.q(qui), [(None,)])
        self.c.execute("UPDATE grappe SET personne_id = ? WHERE id = ?", (KARIM, g))
        self.assertEqual(self.q(qui), [(KARIM,)])
        self.c.execute("UPDATE apparition SET personne_id = ? WHERE id = ?", (LEA, a))
        self.assertEqual(self.q(qui), [(LEA,)])

    def test_compter(self):
        s = self.session()
        for n in range(20):
            p = self.photo()
            self.lien("sourit" if n < 18 else "visage_neutre", p, self.vu(p, KARIM), session=s)
        r = self.q("SELECT SUM(type_lien_id = 'sourit'), COUNT(*) FROM lien_retenu WHERE personne_id = 1 AND serie = 'expression'")
        self.assertEqual(r, [(18, 20)])

    def test_liens_incoherents_refuses(self):
        p1, p2 = self.photo(), self.photo(); k = self.vu(p1, KARIM)
        sql = "INSERT INTO lien(type_lien_id, extrait_id, apparition_id, autre_apparition_id) VALUES ('a_cote_de', ?, ?, ?)"
        self.refuse(sql, p2, k, None)
        self.refuse(sql, p1, k, k)

    def anecdote(self, texte, evenement=1, personnes=()):
        a = self.ajoute("anecdote", evenement_id=evenement, texte=texte, auteur_id=LEA)
        for p in personnes:
            self.ajoute("anecdote_personne", anecdote_id=a, personne_id=p)
        return a, self.ajoute("extrait", anecdote_id=a, type="texte", texte=texte)

    def test_lien_dans_une_anecdote(self):
        a, e = self.anecdote("Karim a cuisiné pour tout le monde")
        k = self.ajoute("apparition", extrait_id=e, personne_id=KARIM)
        self.lien("role", e, k, texte="cuisinier", session=self.session(CLAUDE))
        self.assertEqual(self.q("SELECT personne_id, texte FROM lien_retenu"), [(KARIM, "cuisinier")])
        self.c.execute("DELETE FROM anecdote WHERE id = ?", (a,))
        self.assertEqual(self.q("SELECT COUNT(*) FROM lien"), [(0,)])

    def anecdotes(self):
        return self.q("SELECT id, evenement_id FROM anecdote ORDER BY id")

    def test_supprimer_l_evenement_d_une_anecdote(self):
        self.anecdote("sans personne")
        a, _ = self.anecdote("avec Karim", personnes=[KARIM])
        self.c.execute("DELETE FROM evenement WHERE id = 1")
        self.assertEqual(self.anecdotes(), [(a, None)])

    def test_supprimer_les_personnes_d_une_anecdote(self):
        a, _ = self.anecdote("Karim et Léa", None, [KARIM, LEA])
        b, _ = self.anecdote("Karim à la sortie", 1, [KARIM])
        self.c.execute("DELETE FROM personne WHERE id = ?", (KARIM,))
        self.assertEqual(self.anecdotes(), [(a, None), (b, 1)])
        self.c.execute("DELETE FROM personne WHERE id = ?", (LEA,))
        self.assertEqual(self.anecdotes(), [(b, 1)])

    def test_anecdote_garde_une_attache(self):
        a, _ = self.anecdote("x", None, [KARIM])
        self.refuse("DELETE FROM anecdote_personne WHERE anecdote_id = ?", a)
        b, _ = self.anecdote("y")
        self.refuse("UPDATE anecdote SET evenement_id = NULL WHERE id = ?", b)
        self.c.execute("DELETE FROM anecdote WHERE id = ?", (a,))
        self.assertEqual(self.anecdotes(), [(b, 1)])

    def test_matiere_d_un_recap(self):
        self.ajoute("recap", id=2, titre="Décembre seulement")
        self.ajoute("recap_evenement", recap_id=2, evenement_id=2)
        self.ajoute("participation", evenement_id=1, personne_id=KARIM)
        self.ajoute("participation", evenement_id=2, personne_id=KARIM)
        self.ajoute("participation", evenement_id=2, personne_id=LEA)
        juin, decembre = self.photo(1), self.photo(2)
        a_juin = self.anecdote("juin")[1]
        libre = self.anecdote("Karim et Léa", None, [KARIM, LEA])[1]
        paul = self.anecdote("Paul, absent", None, [PAUL])[1]
        matiere = lambda r: [x for (x,) in self.q("SELECT extrait_id FROM recap_extrait WHERE recap_id = ?", r)]
        self.assertCountEqual(matiere(1), [juin, decembre, a_juin, libre])
        self.assertCountEqual(matiere(2), [decembre, libre])
        self.assertNotIn(paul, matiere(1))

    def test_extrait_a_une_seule_origine(self):
        p = self.photo(); f = self.q("SELECT fichier_id FROM extrait WHERE id = ?", p)[0][0]
        a, _ = self.anecdote("x")
        sql = "INSERT INTO extrait(fichier_id, anecdote_id, type, ordre, texte) VALUES (?, ?, ?, 5, 'x')"
        self.refuse(sql, None, None, "texte")
        self.refuse(sql, f, a, "texte")
        self.refuse(sql, None, a, "image")

    # ---- album ----

    def video(self, instants):
        f = self.ajoute("fichier", evenement_id=1, chemin="v.mp4", mime_type="video/mp4", taille=9, empreinte="v")
        return f, [self.ajoute("extrait", fichier_id=f, type="image", ordre=n, debut_ms=ms, chemin=f"v{n}.jpg")
                   for n, ms in enumerate(instants)]

    def test_album_photos_et_videos(self):
        p1, p2 = self.photo(), self.photo()
        self.vu(p1, KARIM); self.vu(p2, LEA)
        f, images = self.video([0, 2000, 4000])
        self.vu(images[1], KARIM); self.vu(images[2], KARIM)
        r = self.q("SELECT mime_type, premier_ms, nb_images FROM album WHERE personne_id = 1 ORDER BY fichier_id")
        self.assertEqual(r, [("image/jpeg", None, 1), ("video/mp4", 2000, 2)])

    def test_album_suit_les_corrections(self):
        p = self.photo(); a = self.vu(p, KARIM)
        self.c.execute("UPDATE apparition SET personne_id = ? WHERE id = ?", (LEA, a))
        self.assertEqual(self.q("SELECT personne_id FROM album"), [(LEA,)])
        self.ajoute("apparition", extrait_id=p, personne_id=PAUL)  # de dos, ajouté à la main
        self.assertEqual(self.q("SELECT personne_id FROM album ORDER BY 1"), [(LEA,), (PAUL,)])

    def test_album_sans_inconnus_ni_citations(self):
        self.ajoute("apparition", extrait_id=self.photo(), grappe_id=self.ajoute("grappe", personne_id=None))
        e = self.anecdote("Karim a perdu les clés")[1]
        self.ajoute("apparition", extrait_id=e, personne_id=KARIM)
        self.assertEqual(self.q("SELECT * FROM album"), [])

    def test_video_comptee_une_fois(self):
        s = self.session(); p = self.photo()
        self.lien("visage_neutre", p, self.vu(p, KARIM), session=s)
        for e in self.video([0, 2000, 4000])[1]:
            self.lien("sourit", e, self.vu(e, KARIM), session=s)
        r = self.q("""SELECT type_lien_id, COUNT(DISTINCT fichier_id) FROM lien_retenu
                      JOIN extrait ON extrait.id = extrait_id GROUP BY 1 ORDER BY 1""")
        self.assertEqual(r, [("sourit", 1), ("visage_neutre", 1)])

    # ---- sessions ----

    def test_continuer_avec_un_autre_modele(self):
        photos = [self.photo() for _ in range(3)]
        s1 = self.session(MEDIAPIPE)
        for p in photos:
            self.ajoute("tache", session_id=s1, extrait_id=p, famille_id="expressions")
        self.c.execute("UPDATE tache SET etat = 'terminee' WHERE extrait_id = ?", (photos[0],))
        self.lien("sourit", photos[0], self.vu(photos[0], KARIM), session=s1)
        self.refuse("UPDATE session SET moteur_id = 2 WHERE id = ?", s1)
        self.c.execute("UPDATE session SET etat = 'arretee' WHERE id = ?", (s1,))
        s2 = self.session(CLAUDE)
        self.c.execute("UPDATE tache SET session_id = ? WHERE session_id = ? AND etat <> 'terminee'", (s2, s1))
        self.assertEqual(self.q("SELECT session_id, COUNT(*) FROM tache GROUP BY 1"), [(s1, 1), (s2, 2)])
        self.assertEqual(self.expression(photos[0]), [("sourit",)])

    def test_taches_incoherentes_refusees(self):
        s, p = self.session(), self.photo()
        sql = "INSERT INTO tache(session_id, extrait_id, famille_id) VALUES (?, ?, ?)"
        self.refuse(sql, s, p, None)
        self.c.execute(sql, (s, p, "expressions"))
        self.refuse(sql, s, p, "expressions")

    def test_connexion_en_ligne_exige_un_jeton(self):
        self.refuse("INSERT INTO connexion(moteur_id, portee) VALUES (3, 'en_ligne')")

    # ---- créations ----

    def test_versions_et_modele_de_chacune(self):
        self.creation(session=self.session(CLAUDE, "raconter", indications="ton humoristique"))
        self.creation(session=self.session(CHATGPT, "raconter", indications="plus court"))
        self.creation(session=None)
        r = self.q("""SELECT c.version, m.nom, s.indications, c.choisie FROM creation c
                      LEFT JOIN session s ON s.id = c.session_id LEFT JOIN moteur m ON m.id = s.moteur_id ORDER BY 1""")
        self.assertEqual(r, [(1, "Claude", "ton humoristique", 0), (2, "ChatGPT", "plus court", 0), (3, None, None, 1)])

    def test_histoire_du_groupe_distincte(self):
        k = self.creation(); g = self.creation(personne=None, sources=[k])
        self.assertEqual(self.q("SELECT id FROM creation WHERE choisie = 1 ORDER BY id"), [(k,), (g,)])

    def test_nouveau_type_sans_changer_la_base(self):
        self.creation(type="musique")

    def test_changer_d_histoire_signale_le_visuel(self):
        h1 = self.creation(); v = self.creation("visuel", sources=[h1])
        film = self.creation("film", sources=[v]); autre = self.creation(personne=LEA)
        self.assertEqual(self.a_revoir(), set())
        self.creation()
        self.assertEqual(self.a_revoir(), {v, film})
        self.choisir(h1)
        self.assertEqual(self.a_revoir(), set())
        self.assertNotIn(autre, self.a_revoir())

    def test_corriger_un_lien_signale_l_histoire(self):
        p = self.photo(); k = self.vu(p, KARIM)
        l = self.lien("sourit", p, k, session=self.session())
        h = self.creation(liens=[l]); v = self.creation("visuel", sources=[h])
        self.assertEqual(self.a_revoir(), set())
        self.lien("visage_neutre", p, k)
        self.assertEqual(self.a_revoir(), {h, v})

    def test_meme_lien_confirme_ne_signale_rien(self):
        p = self.photo(); k = self.vu(p, KARIM)
        self.creation(liens=[self.lien("sourit", p, k, session=self.session())])
        self.lien("sourit", p, k, session=self.session(CLAUDE)); self.lien("sourit", p, k)
        self.assertEqual(self.a_revoir(), set())

    def test_corriger_un_visage_signale_l_histoire(self):
        p = self.photo(); k = self.vu(p, KARIM)
        h = self.creation(liens=[self.lien("sourit", p, k, session=self.session())])
        self.c.execute("UPDATE apparition SET personne_id = ? WHERE id = ?", (LEA, k))
        self.assertEqual(self.a_revoir(), {h})

    def test_creation_terminee_est_figee(self):
        h1, h2 = self.creation(), self.creation()
        self.refuse("UPDATE creation SET contenu = 'x' WHERE id = ?", h1)
        self.refuse("UPDATE creation SET choisie = 1 WHERE id = ?", h1)
        vide = self.ajoute("creation", recap_id=1, type="histoire", personne_id=LEA, version=1)
        self.refuse("UPDATE creation SET choisie = 1 WHERE id = ?", vide)
        self.assertIsNotNone(h2)

    # ---- ensemble ----

    def test_supprimer_un_evenement(self):
        p = self.photo(1); garde = self.photo(2); s = self.session()
        self.lien("sourit", p, self.vu(p, KARIM), session=s)
        self.lien("sourit", garde, self.vu(garde, KARIM), session=s)
        self.c.execute("DELETE FROM evenement WHERE id = 1")
        self.assertEqual(self.q("SELECT extrait_id FROM lien"), [(garde,)])
        self.assertEqual(self.q("SELECT COUNT(*) FROM personne"), [(3,)])
        self.assertEqual(self.q("PRAGMA foreign_key_check"), [])

    def test_fichier_en_double_refuse(self):
        self.photo()
        self.refuse("INSERT INTO fichier(evenement_id, chemin, mime_type, taille, empreinte) VALUES (1, 'p', 'image/jpeg', 1, 'h0')")

    def test_vitesse_20000_liens(self):
        s1, s2 = self.session(), self.session(CLAUDE)
        for _ in range(2000):
            p = self.photo(); k, l = self.vu(p, KARIM), self.vu(p, LEA)
            for s in (s1, s2):
                self.lien("sourit", p, k, session=s); self.lien("debout", p, k, session=s)
                self.lien("a_cote_de", p, k, l, session=s); self.lien("rit", p, l, session=s)
                self.lien("se_passe_a", p, texte="plage", session=s)
        t = time.perf_counter()
        self.assertEqual(self.q("SELECT COUNT(*) FROM lien_retenu"), [(10000,)])
        d = time.perf_counter() - t
        print(f"\n20 000 liens triés en {d:.2f} s")
        self.assertLess(d, 5)


if __name__ == "__main__":
    unittest.main()
