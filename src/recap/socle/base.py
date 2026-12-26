"""Ouverture et mise à jour de la base SQLite."""
import json
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from dataclasses import asdict
from pathlib import Path

from recap.socle import catalogue
from recap.socle.chemins import ressource

VERSION = 2
# Ce qui amène une base déjà créée à cette version. Une base neuve part directement de schema.sql.
_MISES_A_JOUR = {
    2: ["ALTER TABLE famille ADD COLUMN perso INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE famille ADD COLUMN actif INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE type_lien ADD COLUMN regle TEXT",
        "ALTER TABLE type_lien ADD COLUMN cree_le TEXT"],
}


def connecter(chemin: Path) -> sqlite3.Connection:
    c = sqlite3.connect(chemin, timeout=10, isolation_level=None, check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys = ON")
    c.execute("PRAGMA synchronous = NORMAL")  # sûr avec le journal WAL, et bien plus rapide
    return c


@contextmanager
def en_une_fois(c: sqlite3.Connection) -> Iterator[None]:
    c.execute("BEGIN IMMEDIATE")
    try:
        yield
        c.execute("COMMIT")
    except BaseException:
        if c.in_transaction:
            c.execute("ROLLBACK")
        raise


def preparer(chemin: Path) -> None:
    """Crée la base au premier lancement, puis remet à jour ce qui est livré avec l'app."""
    with closing(connecter(chemin)) as c:
        c.execute("PRAGMA journal_mode = WAL")
        version = c.execute("PRAGMA user_version").fetchone()[0]
        if version > VERSION:
            raise RuntimeError("Cette base vient d'une version plus récente de Recap.")
        if version == 0:
            schema = ressource("conception/schema.sql").read_text(encoding="utf-8")
            c.executescript(f"BEGIN;\n{schema}\nPRAGMA user_version = {VERSION};\nCOMMIT;")
        else:
            _mettre_a_jour(c, version)
        c.execute("BEGIN")
        _charger_catalogue(c)
        _charger_guides(c)
        _charger_moteurs(c)
        c.execute("COMMIT")


def _mettre_a_jour(c: sqlite3.Connection, version: int) -> None:
    """Toutes les étapes ou aucune : une coupure au milieu laisse la base comme avant."""
    with en_une_fois(c):
        for suivante in range(version + 1, VERSION + 1):
            for etape in _MISES_A_JOUR[suivante]:
                c.execute(etape)
        c.execute(f"PRAGMA user_version = {VERSION}")


def _charger_catalogue(c: sqlite3.Connection) -> None:
    c.executemany(
        """INSERT INTO famille(id, nom, type_extrait, prerequis_id) VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET nom = excluded.nom, type_extrait = excluded.type_extrait,
             prerequis_id = excluded.prerequis_id""",
        [(id_, nom, type_, catalogue.PREREQUIS.get(id_)) for id_, (nom, type_) in catalogue.FAMILLES.items()])
    types = catalogue.lire_types(ressource("liens.md").read_text(encoding="utf-8"))
    c.execute("UPDATE type_lien SET actif = 0 WHERE cree_le IS NULL")  # un type retiré du catalogue garde ses liens
    c.executemany(
        """INSERT INTO type_lien(id, famille_id, libelle, serie, concerne, precise, reciproque, fiabilite, actif)
           VALUES (:id, :famille_id, :libelle, :serie, :concerne, :precise, :reciproque, :fiabilite, 1)
           ON CONFLICT(id) DO UPDATE SET famille_id = excluded.famille_id, libelle = excluded.libelle,
             serie = excluded.serie, concerne = excluded.concerne, precise = excluded.precise,
             reciproque = excluded.reciproque, fiabilite = excluded.fiabilite, actif = 1""",
        [asdict(t) for t in types])


def _charger_guides(c: sqlite3.Connection) -> None:
    tons = [("ton", *catalogue.lire_ton(p)) for p in sorted(ressource("guides").glob("*.md"))]
    marques = [("marque", *catalogue.lire_marque(p))
               for p in sorted(ressource("marques").glob("*.md")) if p.name != "questions.md"]
    c.executemany(
        """INSERT INTO guide(type, nom, contenu, reglages, fourni) VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(type, nom) DO UPDATE SET contenu = excluded.contenu, reglages = excluded.reglages
           WHERE fourni = 1""",
        tons + marques)


def _charger_moteurs(c: sqlite3.Connection) -> None:
    for nom, genre, reglages, travaux in catalogue.MOTEURS:
        c.execute("""INSERT INTO moteur(nom, genre, reglages) VALUES (?, ?, ?)
                     ON CONFLICT(nom, version) DO UPDATE SET genre = excluded.genre, reglages = excluded.reglages""",
                  (nom, genre, json.dumps(reglages)))
        id_ = c.execute("SELECT id FROM moteur WHERE nom = ? AND version = ''", (nom,)).fetchone()["id"]
        c.executemany("INSERT OR IGNORE INTO capacite(moteur_id, travail) VALUES (?, ?)", [(id_, t) for t in travaux])
