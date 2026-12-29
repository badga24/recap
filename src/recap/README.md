# Le serveur

Python, FastAPI et SQLite. Le code est rangé en couches, comme l'interface : **une couche n'utilise que celles qui sont en dessous d'elle.**

```
lancement      démarre le serveur et ouvre le navigateur
 └─ entrees    par où on parle à l'app : routes, serveur MCP, adresse en ligne, wifi
     └─ domaines       un dossier par domaine ; un domaine n'utilise jamais un autre domaine
         └─ communs        ce qui sert à plusieurs domaines
             └─ moteurs        un adaptateur par moteur : un fournisseur d'IA, ou un modèle de l'app
                 └─ socle          la base, les fichiers, les images, l'ordinateur
```

`tests/test_architecture_serveur.py` vérifie cette règle sur chaque PR, et dit quel import la casse.

## Les domaines

| Dossier de `domaines/` | Ce qu'il fait | Routes |
|---|---|---|
| `evenements` | le groupe, le dépôt des fichiers, les anecdotes, les liens relevés à la main | `evenements` |
| `analyse` | relever les liens avec un modèle, regrouper les visages | `analyse` |
| `recaps` | compter, puis faire raconter et vérifier une histoire | `recaps` |
| `visuels` | marques, mise en scène, musiques, page et vidéo | `visuels` |
| `connexions` | les accès donnés à une IA ou à une personne | `connexions` |

## Ce qui sert à tous

| Module de `communs/` | Rôle |
|---|---|
| `sessions` | la file de travail : lancer, mettre en pause, reprendre |
| `creations` | les versions d'une histoire ou d'un visuel |
| `masque` | remplacer les noms avant tout envoi à un modèle, et l'inverse |
| `contrat` | le format des réponses d'un modèle, et leur refus |
| `extraits`, `preparation` | ce qu'on analyse dans un fichier |
| `modeles` | les modèles de chaque fournisseur : ceux qu'on connaît d'avance, et ceux du créateur |
| `guides`, `signalements`, `erreurs` | les tons et marques du créateur, ce qui est à relire, ce qui n'existe plus |

`sessions` ne connaît aucun domaine. Chacun y ajoute ce qu'il sait faire, dans `PAS`, `APRES` ou `A_L_ARRET` : par exemple `sessions.PAS["raconter"]`, à la fin de `domaines/recaps/recaps.py`.

## Les langues
Le code écrit ses messages en français, et les garde ainsi dans la base. Les routes les traduisent au dernier moment, avec `socle/langues` : `traduire` pour un message déjà rempli, `dire` pour une phrase à trous. Un nouveau message a sa traduction dans `socle/langues/en.py` ; `tests/test_langues.py` échoue si elle manque.

Une histoire garde la langue dans laquelle elle a été écrite, et sa page la suit. Ce qui est destiné à un modèle (consignes, refus, outils MCP) reste en français.

## Qu'est-ce que je touche ?

| Je modifie | À revoir |
|---|---|
| `domaines/recaps/` | les récaps, et les entrées qui s'en servent |
| `communs/` | les domaines qui l'importent : `grep -rl "communs.*masque" src/recap` |
| `moteurs/` | tout ce qui demande à un modèle : analyse, récaps, visuels |
| `socle/` | tout le serveur |
| une route | l'écran en face, dans `interface/` |

## Où mettre un nouveau fichier ?
1. Une règle ou un calcul d'un seul domaine : dans le dossier de ce domaine
2. Il sert à deux domaines : `communs/`
3. Il ne sait rien de Recap (lire une image, lancer un programme) : `socle/`
4. Il reçoit une demande de l'extérieur : `entrees/`. Une route vérifie la demande, puis laisse faire le domaine

Un import s'écrit en entier : `from recap.communs import masque`.
