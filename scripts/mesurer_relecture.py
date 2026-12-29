"""Mesure ce que le créateur répond aux faits trouvés par les modèles, pour régler la fiabilité dans liens.md.

    python scripts/mesurer_relecture.py [recap.db]        sans fichier : la base de l'app

Lit la base sans rien y changer, et n'affiche aucun prénom ni aucune précision.
"""
import sqlite3
import sys
from collections import Counter
from contextlib import closing
from datetime import datetime
from pathlib import Path

from recap.socle.chemins import dossier_donnees

TROP_VITE = 2  # secondes : en dessous, la question n'a sans doute pas été lue

# Une ligne par fait et par modèle, comme les questions posées : un lien réciproque n'en fait qu'une, un inconnu n'en fait pas.
# Refusé : retiré, ou remplacé par le créateur dans la même série.
_FAITS = """
SELECT j.fiabilite, j.type_lien_id AS type, TRIM(m.nom || ' ' || IFNULL(s.modele, '')) AS modele, MAX(j.confiance) AS confiance,
       CASE WHEN MAX(j.faux) THEN 'refuse' WHEN MAX(j.confirme) THEN 'confirme' WHEN MAX(j.tranche) THEN 'refuse' ELSE 'sans_avis' END AS avis
FROM lien_juge j JOIN type_lien t ON t.id = j.type_lien_id JOIN session s ON s.id = j.session_id JOIN moteur m ON m.id = s.moteur_id
WHERE (j.apparition_id IS NULL OR j.personne_id IS NOT NULL) AND (j.autre_apparition_id IS NULL OR j.autre_personne_id IS NOT NULL)
  AND (t.reciproque = 0 OR j.personne_id < j.autre_personne_id)
GROUP BY j.cle, 3"""

_CONFIRMES_LE = """
SELECT MIN(j.cree_le) AS le FROM lien_juge j JOIN type_lien t ON t.id = j.type_lien_id
WHERE j.session_id IS NULL AND j.retire = 0 AND (t.reciproque = 0 OR j.personne_id < j.autre_personne_id)
  AND j.cle IN (SELECT cle FROM lien_juge WHERE session_id IS NOT NULL)
GROUP BY j.cle ORDER BY le"""


def tranche(confiance: float | None) -> str:
    if confiance is None:
        return "non donnée"
    bas = min(int(confiance * 20 + 1e-9), 19) * 5
    return f"{bas / 100:.2f} à {(bas + 5) / 100:.2f}"


def mesurer(c: sqlite3.Connection) -> tuple[dict[tuple, Counter], dict[tuple, Counter]]:
    """Les avis par (fiabilité, type, modèle), puis par (fiabilité, type, tranche de confiance)."""
    par_modele: dict[tuple, Counter] = {}
    par_confiance: dict[tuple, Counter] = {}
    for f in c.execute(_FAITS):
        par_modele.setdefault((f["fiabilite"], f["type"], f["modele"]), Counter())[f["avis"]] += 1
        par_confiance.setdefault((f["fiabilite"], f["type"], tranche(f["confiance"])), Counter())[f["avis"]] += 1
    return par_modele, par_confiance


def rythme(c: sqlite3.Connection) -> tuple[int, int]:
    """Combien de confirmations, et combien sont arrivées trop vite après la précédente pour avoir été lues."""
    dates = [datetime.fromisoformat(d["le"]) for d in c.execute(_CONFIRMES_LE)]
    return len(dates), sum((b - a).total_seconds() < TROP_VITE for a, b in zip(dates, dates[1:]))


def afficher(titre: str, colonne: str, lignes: dict[tuple, Counter]) -> None:
    print(f"\n{titre}\n{'':2}{'type':34}{colonne:32}{'confirmés':>10}{'refusés':>9}{'sans avis':>11}{'justes':>8}")
    for (fiabilite, type_, detail), n in sorted(lignes.items(), key=lambda li: (li[0][0], li[0][1], li[0][2])):
        juges = n["confirme"] + n["refuse"]
        part = f"{n['confirme'] / juges:.0%}" if juges else "-"
        print(f"{fiabilite} {type_[:33]:34}{detail[:31]:32}{n['confirme']:>10}{n['refuse']:>9}{n['sans_avis']:>11}{part:>8}")


def main(chemin: Path) -> None:
    if not chemin.is_file():
        sys.exit(f"Aucune base ici : {chemin}")
    with closing(sqlite3.connect(f"{chemin.resolve().as_uri()}?mode=ro", uri=True)) as c:
        c.row_factory = sqlite3.Row
        par_modele, par_confiance = mesurer(c)
        nombre, vite = rythme(c)
        images = c.execute("SELECT COUNT(*) FROM extrait WHERE type = 'image'").fetchone()[0]
    afficher("Par modèle", "modèle", par_modele)
    afficher("Par confiance", "confiance", par_confiance)
    print(f"\n{images} images. {nombre} faits confirmés, dont {vite} moins de {TROP_VITE} s après le précédent : ceux-là sont à vérifier à part.")
    print("En A et B, un fait juste n'est jamais confirmé : seuls les refus y disent quelque chose.")


if __name__ == "__main__":
    if len(sys.argv) > 2 or sys.argv[1:] in (["-h"], ["--help"]):
        sys.exit(__doc__)
    main(Path(sys.argv[1]) if len(sys.argv) == 2 else dossier_donnees() / "recap.db")
