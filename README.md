# Recap

Le récap de fin d'année façon Spotify, mais pour un groupe : une sortie entre amis, une association, une équipe.

On dépose des photos, des vidéos et des anecdotes. Recap relève ce qui s'y passe, compte, puis une IA raconte l'histoire de chaque personne et celle du groupe, à partir de faits vérifiables.

> **En construction.** Pour l'instant, l'app permet de créer des événements, d'y déposer photos, vidéos et documents, d'indiquer qui était là, d'écrire des anecdotes et de relever à la main ce qu'on voit sur chaque photo. La suite est décrite dans [`conception/`](conception/architecture.md).

## Principes
- L'app et la base sont **sur ton ordinateur**.
- Les modèles relèvent des faits sans interpréter. L'interprétation vient seulement au moment de raconter.
- Le modèle est au choix à chaque étape : local, Claude Code, Codex, ou une IA en ligne.
- Les prénoms ne sont pas envoyés aux modèles, et rien n'est partagé sans relecture.

## Lancer depuis le code
Il faut Python 3.12 et Node 22, ou plus récents.

```bash
git clone https://github.com/badga24/recap.git
cd recap
python3 -m venv .venv
.venv/bin/pip install -e '.[dev]'
npm --prefix interface ci
npm --prefix interface run build
.venv/bin/recap
```

## Fabriquer le programme cliquable
```bash
.venv/bin/python outils/construire.py
```
Le programme arrive dans `dist/`. Sous Linux, `--raccourci` l'ajoute au menu des applications.

## Tests
```bash
.venv/bin/python -m pytest
```

## Se repérer

| Dossier | Contenu |
|---|---|
| [`conception/`](conception/architecture.md) | l'architecture, les contrats, les calculs, la base et les écrans |
| [`liens.md`](liens.md) | ce que l'app sait relever |
| `guides/`, `marques/` | les tons et les identités visuelles |
| `src/recap/` | le serveur (Python, FastAPI, SQLite) |
| `interface/` | l'interface (React, Vite) |
| `tests/` | les tests |

## Où vont tes données
Dans le dossier de données de ton système (`~/.local/share/recap` sous Linux), jamais dans le dépôt. Pour en utiliser un autre, par exemple pour des essais :

```bash
RECAP_DONNEES=/chemin/vers/un/dossier .venv/bin/recap
```

## Contribuer
Tout passe par une branche et une PR vers `dev`. `master` contient la dernière version publiée. Les règles sont dans [`CLAUDE.md`](CLAUDE.md).

## Licence
[MIT](LICENSE)
