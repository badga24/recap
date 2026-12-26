# L'interface

React, Vite et Tailwind. Le code est rangé en couches : **une couche n'utilise que celles qui sont en dessous d'elle.** Modifier un écran ne peut donc rien casser dans un autre.

```
app            assemble les écrans : adresses, en-tête, arrêt du programme
 └─ ecrans     un dossier par domaine ; un domaine n'utilise jamais un autre domaine
     └─ communs        ce qui connaît Recap et sert à plusieurs domaines
         ├─ api            les appels au serveur et leurs types
         └─ bibliotheque   les composants visuels, qui ne savent rien de Recap

langues        les textes de l'app, traduits ; toutes les couches s'en servent
vitrine        la page qui montre bibliotheque et communs aux contributeurs
```

`tests/test_architecture.py` vérifie cette règle sur chaque PR, et dit quel import la casse.

## Les domaines

| Dossier de `ecrans/` | Ce qu'on y fait | Données |
|---|---|---|
| `accueil` | retrouver ses événements, ses récaps et les personnes, voir ce qui reste à régler | toutes |
| `evenements` | voir un événement et ses récaps, déposer la matière : fichiers, participants, anecdotes, consignes. Tout le monde, et la fiche d'une personne | `evenements`, `recaps` |
| `liens` | relever les liens à la main | `evenements` |
| `analyse` | lancer les modèles, nommer les visages, relire | `analyse` |
| `recaps` | composer un récap, écrire et corriger les histoires | `recaps` |
| `visuels` | mettre une histoire en images, filmer, partager | `visuels`, `connexions` |
| `marques` | régler une signature | `visuels` |
| `confidentialite` | dire ce qui reste sur l'ordinateur, et ce qu'une IA reçoit | `analyse` |
| `reglages` | relier une IA, signatures, tons, modèles. Une adresse par section : `#/reglages/tons` | toutes |

## Qu'est-ce que je touche ?

| Je modifie | À revoir |
|---|---|
| un fichier de `ecrans/recaps/` | les écrans des récaps |
| `communs/` | les domaines qui l'importent : `grep -rl communs/CarteSession interface/src` |
| `api/` | les écrans qui lisent ces données, et la route du serveur en face |
| `bibliotheque/` | toute l'app |

La page de la bibliothèque dit pour chaque composant quels domaines l'utilisent, directement ou non.

## La bibliothèque
Une page montre tous les composants partagés, avec leurs variantes. Regarde-la avant d'en créer un :
```bash
npm --prefix interface run dev        # puis http://127.0.0.1:5173/bibliotheque.html
```
Elle n'entre pas dans l'app construite. Un écran ne style pas lui-même un bouton, un champ ou une carte : il prend ceux de la bibliothèque, et leur donne seulement sa mise en page (`className="mt-3"`).

Pour ajouter un composant à `bibliotheque/` ou à `communs/` :
1. Un fichier à son nom, avec un commentaire qui dit quand s'en servir
2. Ses variantes sont une option nommée (`genre`, `etat`), pas des classes à recopier
3. Une `Fiche` dans `src/vitrine/Vitrine.tsx`, avec chaque variante. Un test échoue si elle manque

## Le mouvement
Ce que chaque mouvement veut dire est dans [l'image de marque](../docs/image-de-marque.md#le-mouvement). Pour un nouvel écran :
- Son adresse, dans `ECRANS` (`app/App.tsx`), porte un nombre : sa distance à l'accueil. C'est lui qui dit de quel côté l'écran arrive
- `data-voyage="evenements/3"` sur son titre et sur la carte qui y mène : le titre passe de l'une à l'autre
- `useNaissances` pour une liste où l'on ajoute, `animer` pour un formulaire qui s'ouvre sur place, `Coche` et `Suite` pour ce qui est fini et ce qui vient après
- `faireRire()` (`communs/rire.ts`) quand une étape est franchie, rarement

## Les textes et les langues
Tout ce qui s'affiche passe par `@/langues`. La clé est la phrase française elle-même :
```tsx
t("Visage {n}", { n: 3 })                                    // une valeur
compter(n, "fichier")                                        // un nombre et son nom, accordés
phrase("<a>Tes données</a> restent ici", { a: (x) => <LienTexte href="…">{x}</LienTexte> })
```
Une même phrase qui a deux sens prend un suffixe, qui ne s'affiche pas : `t("o|touche du clavier")`.

La traduction va dans `src/langues/en.ts`. Si elle manque, `npm run build` échoue et montre la phrase. Les dates et les nombres suivent `locale()`.

**Ajouter une langue**, par exemple `es` :
1. `src/langues/es.ts` sur le modèle de `en.ts`, puis une ligne dans `TABLES` et les mots de `compter`, dans `src/langues/index.ts`
2. Côté serveur, `src/recap/socle/langues/es.py`, puis une ligne dans `TABLES` et une dans `NOMS`
3. Les tons dans `guides/es/`

## Où mettre un nouveau fichier ?
1. Il sert à un seul domaine : dans le dossier de ce domaine. C'est le cas le plus courant.
2. Il sert à deux domaines ou plus, et il connaît Recap (une session, un modèle, un récap) : `communs/`.
3. Il pourrait servir tel quel dans une autre app : `bibliotheque/`.

Un import vers une autre couche s'écrit `@/api/recaps` ; dans le même dossier, `./SceneHistoire`.

## Travailler dessus
```bash
.venv/bin/python scripts/dev.py       # le serveur et l'interface, qui se mettent à jour tout seuls
```
Avant une PR : `npm --prefix interface run build` et `.venv/bin/python -m pytest`.
