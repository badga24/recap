"""Ouverture et mise à jour de la base SQLite."""
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from dataclasses import asdict
from pathlib import Path

from recap import catalogue
from recap.chemins import ressource

VERSION = 1


def connecter(chemin: Path) -> sqlite3.Connection:
    c = sqlite3.connect(chemin, timeout=10, isolation_level=None, check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys = ON")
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
        c.execute("BEGIN")
        _charger_catalogue(c)
        _charger_guides(c)
        c.execute("COMMIT")


def _charger_catalogue(c: sqlite3.Connection) -> None:
    c.executemany(
        """INSERT INTO famille(id, nom, type_extrait) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET nom = excluded.nom, type_extrait = excluded.type_extrait""",
        [(id_, nom, type_) for id_, (nom, type_) in catalogue.FAMILLES.items()])
    types = catalogue.lire_types(ressource("liens.md").read_text(encoding="utf-8"))
    c.execute("UPDATE type_lien SET actif = 0")  # un type retiré du catalogue garde ses liens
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
