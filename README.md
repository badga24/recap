# Recap

Le récap de fin d'année façon Spotify, mais pour un groupe : une sortie entre amis, une association, une équipe.

On dépose des photos, des vidéos et des anecdotes. Recap relève ce qui s'y passe, compte, puis une IA raconte l'histoire de chaque personne et celle du groupe, à partir de faits vérifiables.

> **En construction.** Pour l'instant, l'app se lance et permet de créer des événements. La suite est décrite dans [`conception/`](conception/architecture.md).

## Principes
- L'app et la base sont **sur ton ordinateur**.
- Les modèles relèvent des faits sans interpréter. L'interprétation vient seulement au moment de raconter.
- Le modèle est au choix à chaque étape : local, Claude Code, Codex, ou une IA en ligne.
- Les prénoms ne sont pas envoyés aux modèles, et rien n'est partagé sans relecture.

## Lancer depuis le code
Il faut Python 3.12 et Node 22, ou plus récents.

```bash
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
| [`IDEE.md`](IDEE.md) | l'idée et le sommaire de la conception |
| [`liens.md`](liens.md) | ce que l'app sait relever |
| `guides/`, `marques/` | les tons et les identités visuelles |
| `src/recap/` | le serveur (Python, FastAPI, SQLite) |
| `interface/` | l'interface (React, Vite) |
| `essais/` | un événement fictif pour tester |
