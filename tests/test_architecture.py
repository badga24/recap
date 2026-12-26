"""Qui a le droit de dépendre de qui. Les couches sont expliquées dans interface/README.md."""
import re
from pathlib import Path

import pytest

# Chaque couche, et celles qu'elle peut utiliser en plus d'elle-même.
INTERFACE = {
    "vitrine": {"communs", "api", "bibliotheque", "langues"},
    "app": {"ecrans", "communs", "api", "bibliotheque", "langues"},
    "ecrans": {"communs", "api", "bibliotheque", "langues"},
    "communs": {"api", "bibliotheque", "langues"},
    "api": {"langues"},
    "bibliotheque": {"langues"},
    "langues": set(),
}
SRC = Path(__file__).resolve().parents[1] / "interface/src"
_IMPORT = re.compile(r"""(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']""")


def importe(texte: str, fichier: Path) -> list[Path]:
    """Les fichiers de l'interface que ce fichier utilise, en chemins depuis src/."""
    trouves = []
    for chemin in _IMPORT.findall(texte):
        if chemin.startswith("@/"):
            cible = SRC / chemin[2:]
        elif chemin.startswith("."):
            cible = (fichier.parent / chemin).resolve()
        else:
            continue  # une bibliothèque installée
        if cible.is_relative_to(SRC):
            trouves.append(cible.relative_to(SRC))
    return trouves


def interdits(texte: str, fichier: Path) -> list[str]:
    ici = fichier.relative_to(SRC).parts
    refus = []
    for cible in importe(texte, fichier):
        la = cible.parts
        if la[0] != ici[0] and la[0] not in INTERFACE[ici[0]]:
            refus.append(f"{'/'.join(ici)} ne peut pas utiliser {cible} : « {ici[0]} » ne connaît pas « {la[0]} »")
        elif ici[0] == la[0] == "ecrans" and ici[1] != la[1]:
            refus.append(f"{'/'.join(ici)} ne peut pas utiliser {cible} : ce qui sert à deux domaines va dans communs/")
    return refus


def test_chaque_fichier_de_l_interface_est_dans_une_couche():
    assert {f.relative_to(SRC).parts[0] for f in SRC.rglob("*") if f.is_file()} == set(INTERFACE)


def test_l_interface_respecte_ses_couches():
    assert [r for f in sorted(SRC.rglob("*.ts*")) for r in interdits(f.read_text(encoding="utf-8"), f)] == []


def test_chaque_composant_partage_est_dans_la_vitrine():
    vitrine = (SRC / "vitrine/Vitrine.tsx").read_text(encoding="utf-8")
    partages = [f"{c}/{f.stem}" for c in ("bibliotheque", "communs") for f in (SRC / c).glob("*.tsx")]
    assert [p for p in partages if f'fichier="{p}"' not in vitrine] == []


@pytest.mark.parametrize("ici, ligne, refuse", [
    ("ecrans/recaps/PageRecap.tsx", 'import { Tons } from "@/ecrans/reglages/Tons";', True),
    ("ecrans/recaps/PageRecap.tsx", 'import { Tons } from "../reglages/Tons";', True),
    ("ecrans/recaps/PageRecap.tsx", 'import { SceneHistoire } from "./SceneHistoire";', False),
    ("ecrans/recaps/PageRecap.tsx", 'import { api } from "@/api/evenements";', False),
    ("bibliotheque/Alerte.tsx", 'import type { Moteur } from "@/api/analyse";', True),
    ("api/recaps.ts", 'export { Alerte } from "@/bibliotheque/Alerte";', True),
    ("communs/Etapes.tsx", 'const Tard = lazy(() => import("@/ecrans/liens/PageLiens"));', True),
    ("app/App.tsx", 'import { useState } from "react";', False),
])
def test_la_verification_voit_les_ecarts(ici, ligne, refuse):
    assert bool(interdits(ligne, SRC / ici)) is refuse
