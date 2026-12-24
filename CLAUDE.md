# Recap

Le récap de fin d'année d'un groupe, sur l'ordinateur de son créateur. Présentation, installation et dossiers : `README.md`. Architecture et ordre de construction : `conception/architecture.md`.

## Flow git
- Une seule branche de référence : `master`. Aucun commit ni push direct dessus.
- Tout changement passe par une branche partie de `master` à jour, puis une PR vers `master`. Un sujet par PR.
- La PR dit ce qui change et comment le vérifier. Les tests passent avant de l'ouvrir.
- Le mainteneur relit et merge. Claude ne merge pas, sauf demande explicite.
- Messages de commit et PR en français.

| Branche | Usage |
|---|---|
| `feat/...` | nouvelle fonctionnalité |
| `bugfix/...` | correction de bug |
| `refactor/...` | réorganisation sans changement de comportement |
| `docs/...` | documentation, conception |
| `test/...` | tests seulement |
| `chore/...` | outillage, dépendances, configuration |

## Dépôt public
N'importe qui doit pouvoir cloner le projet et lancer un récap chez lui.
- Jamais de contenu personnel : photos, vraies personnes, vrais groupes, notes de travail, essais locaux, bases, clés, chemins d'une machine.
- Les exemples et les tests utilisent des personnes fictives (Karim, Léa, Paul...).
- Le code ne dépend d'aucun fichier hors du dépôt. Une nouvelle étape d'installation va dans le `README.md`.
- Avant un commit, relire la liste des fichiers ajoutés.

## Commandes
```bash
.venv/bin/python -m pytest                # tests
npm --prefix interface run build          # interface, vérification des types comprise
.venv/bin/recap --sans-navigateur         # lancer
.venv/bin/python outils/construire.py     # programme cliquable
```

`liens.md`, `guides/`, `marques/` et `conception/schema.sql` sont lus par l'app : les déplacer demande de changer `src/recap/` et `outils/construire.py`.
