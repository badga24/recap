# L'interface

React, Vite et Tailwind. Le code est rangé en couches : **une couche n'utilise que celles qui sont en dessous d'elle.** Modifier un écran ne peut donc rien casser dans un autre.

```
app            assemble les écrans : adresses, en-tête, arrêt du programme
 └─ ecrans     un dossier par domaine ; un domaine n'utilise jamais un autre domaine
     └─ communs        ce qui connaît Recap et sert à plusieurs domaines
         ├─ donnees        les appels au serveur et leurs types
         └─ bibliotheque   les composants visuels, qui ne savent rien de Recap
```

`tests/test_architecture.py` vérifie cette règle sur chaque PR, et dit quel import la casse.

## Les domaines

| Dossier de `ecrans/` | Ce qu'on y fait | Données |
|---|---|---|
| `accueil` | retrouver ses événements, ses récaps et sa signature | toutes |
| `evenements` | déposer la matière : fichiers, participants, anecdotes, consignes, fiche d'une personne | `evenements` |
| `liens` | relever les liens à la main | `evenements` |
| `analyse` | lancer les modèles, nommer les visages, relire | `analyse` |
| `recaps` | composer un récap, écrire et corriger les histoires | `recaps` |
| `visuels` | mettre une histoire en images, filmer, partager | `visuels`, `connexions` |
| `marques` | régler une signature | `visuels` |
| `reglages` | modèles, connexions, tons | `analyse`, `connexions`, `recaps` |

## Qu'est-ce que je touche ?

| Je modifie | À revoir |
|---|---|
| un fichier de `ecrans/recaps/` | les écrans des récaps |
| `communs/` | les domaines qui l'importent : `grep -rl communs/CarteSession interface/src` |
| `donnees/` | les écrans qui lisent ces données, et la route du serveur en face |
| `bibliotheque/` | toute l'app |

## Où mettre un nouveau fichier ?
1. Il sert à un seul domaine : dans le dossier de ce domaine. C'est le cas le plus courant.
2. Il sert à deux domaines ou plus, et il connaît Recap (une session, un modèle, un récap) : `communs/`.
3. Il pourrait servir tel quel dans une autre app : `bibliotheque/`.

Un import vers une autre couche s'écrit `@/donnees/recaps` ; dans le même dossier, `./SceneHistoire`.

## Travailler dessus
```bash
.venv/bin/recap --sans-navigateur     # le serveur, dans un premier terminal
npm --prefix interface run dev        # l'interface, qui se met à jour toute seule
```
Avant une PR : `npm --prefix interface run build` et `.venv/bin/python -m pytest`.
