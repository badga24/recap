# Recap

Le récap de fin d'année d'un groupe, sur l'ordinateur de son créateur. Présentation, installation et dossiers : `README.md`. Architecture et ordre de construction : `conception/architecture.md`.

## Flow git
```
feat/..., bugfix/... ──PR──► dev ──PR──► master
```
- `master` : ce qui est publié. Chaque arrivée sur `master` porte une nouvelle version.
- `dev` : ce qui est prêt pour la prochaine version.
- Aucun commit ni push direct sur ces deux branches.
- Tout changement passe par une branche partie de `dev` à jour, puis une PR vers `dev` (`gh pr create --base dev`). Un sujet par PR.
- La PR dit ce qui change et comment le vérifier. Les tests passent avant de l'ouvrir.
- Le mainteneur relit et merge. Claude ne merge pas, sauf demande explicite.
- Une fois la PR mergée, supprimer sa branche, sur GitHub et en local. Jamais `dev` ni `master`.
- Messages de commit et PR en français.

| Branche | Usage |
|---|---|
| `feat/...` | nouvelle fonctionnalité |
| `bugfix/...` | correction de bug |
| `refactor/...` | réorganisation sans changement de comportement |
| `docs/...` | documentation, conception |
| `test/...` | tests seulement |
| `chore/...` | outillage, dépendances, configuration |

## Versions
Un seul endroit : `src/recap/__init__.py`. Format `X.Y.Z` : Z pour des corrections, Y pour une nouveauté, X à partir de la première version complète, ou pour un changement qui casse l'existant.

Publier une version :
1. Une PR `chore/version-X.Y.Z` vers `dev` qui augmente le numéro
2. Une PR `dev` vers `master`, titrée `Version X.Y.Z`, qui résume les changements. La vérification `version` échoue si le numéro n'a pas augmenté
3. La merger avec un commit de merge, jamais en squash : sinon `dev` et `master` divergent. Ne pas supprimer `dev`
4. Rien d'autre à faire : `programmes.yml` fabrique les programmes Linux et Windows, crée l'étiquette `vX.Y.Z` et publie le tout dans les Releases. Le résumé de la PR devient celui de la version. Vérifier que le passage **Programmes** est vert

## Dépôt public
N'importe qui doit pouvoir cloner le projet et lancer un récap chez lui.
- Jamais de contenu personnel : photos, vraies personnes, vrais groupes, notes de travail, essais locaux, bases, clés, chemins d'une machine. Seule exception : `contributeurs/`, où chacun s'ajoute lui-même.
- Les exemples et les tests utilisent des personnes fictives (Karim, Léa, Paul...).
- Le code ne dépend d'aucun fichier hors du dépôt. Une nouvelle étape d'installation va dans le `README.md`.
- Avant un commit, relire la liste des fichiers ajoutés.

## Couches
Le serveur est en couches (`src/recap/README.md`) : un domaine de `domaines/` n'en importe jamais un autre, et `tests/test_architecture_serveur.py` le vérifie.

## Commandes
```bash
.venv/bin/python -m pytest                # tests
npm --prefix interface run build          # interface, vérification des types comprise
.venv/bin/python scripts/dev.py           # lancer pour travailler dessus : serveur et interface
.venv/bin/recap --sans-navigateur         # lancer l'app construite
.venv/bin/python scripts/construire.py     # programme cliquable
.venv/bin/python scripts/verifier_version.py origin/master   # nouvelle version ?
```

L'interface est en couches (`interface/README.md`) : un domaine de `ecrans/` n'en importe jamais un autre, et `tests/test_architecture.py` le vérifie.

`liens.md`, `guides/`, `marques/`, `lecteur/` et `conception/schema.sql` sont lus par l'app : les déplacer demande de changer `src/recap/` et `scripts/construire.py`.
