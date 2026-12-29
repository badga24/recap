# Architecture

```
Navigateur ──► SERVEUR LOCAL (Python, FastAPI) ──► SQLite + dossier de fichiers
                  │        ▲
                  │        └── serveur MCP ◄── Claude Code, Codex, ChatGPT...
                  └──► file d'attente ──► moteurs : local, commande, api
```

**Une seule porte d'entrée.** Toute écriture passe par le serveur local, y compris celles du MCP. Les vérifications des contrats sont donc au même endroit pour tous les modèles.

## 1. Les modules

| Module | Rôle |
|---|---|
| `interface/` | les écrans, rangés par domaine : [ses couches](../interface/README.md) |
| `matiere` | dépôt, découpe des vidéos et des textes, doublons |
| `groupe` | personnes, participants, anecdotes |
| `masque` | remplacer les noms par des variables, et l'inverse. **Rien ne part vers un modèle sans passer par lui** |
| `sessions` | file d'attente, pause, reprise, changement de modèle |
| `moteurs` | un adaptateur par modèle |
| `contrats` | formats et vérifications |
| `calculs` | moments, constats, `croiser` |
| `marques` | réglages déduits, vérification des contrastes ; la palette est calculée dans l'interface |
| `mise_en_scene`, `visuels` | quelle scène montrer comment |
| `ecriture`, `essai`, `scenes` | les [scènes sur mesure](scenes-sur-mesure.md) : les faire écrire, les essayer, les ranger |
| `page`, `films` | la page HTML (`lecteur/`) et la vidéo |
| `connexions` | les accès : IA reliées et liens de partage |
| `mcp`, `pont` | les outils donnés à une IA reliée, et le petit programme pour celles qui ne savent parler qu'à un programme |
| `exterieur` | l'adresse en ligne : un second serveur et son tunnel |
| `wifi`, `porte_wifi` | l'app sur un autre appareil du même wifi : un serveur de plus, et la porte qui vérifie qui entre |

Où se trouve chaque module, et qui peut dépendre de qui : [les couches du serveur](../src/recap/README.md).

## 2. Les moteurs
Tous offrent la même chose : dire ce qu'ils savent faire, traiter une tâche, s'arrêter.

| Genre | Fonctionnement | Qui lance |
|---|---|---|
| `local` | le modèle tourne dans l'app | l'app |
| `commande` | l'app démarre Claude Code ou Codex, déjà installé et connecté | l'app |
| `mcp` | l'IA vient chercher le travail | l'utilisateur, dans son IA |
| `api` | l'app appelle un service avec la clé du créateur | l'app |

Un moteur `commande` ou `api` est un **fournisseur** : il a plusieurs modèles, et chaque session en retient un. Ceux que l'app connaît d'avance sont dans `socle/catalogue.py` (`MODELES`), à tenir à jour ; ceux que le créateur ajoute sont dans la table `modele`. `communs/modeles.py` réunit les deux.

Pour `mcp`, l'app prépare la session et affiche une phrase à copier : « Continue la session 12 de Recap ». L'IA utilise alors `prochaines_taches` et `rendre_liens`, ou les outils de l'histoire et du visuel.

## 3. Outils MCP

| Outil | Contrat |
|---|---|
| `voir_session` | ce qu'il y a à faire, et où ça en est |
| `prochaines_taches`, `rendre_liens` | `lier/1` |
| `commencer_histoire`, `croiser`, `rendre_histoire` | `raconter/1` |
| `commencer_visuel`, `rendre_mise_en_scene` | `mettre_en_scene/1` |
| `commencer_visuel`, `rendre_decors` | `decor/1` |
| `commencer_motifs`, `rendre_motifs` | `motifs/1` |
| `commencer_scene`, `rendre_scene` | `scene/1` |
| `voir_exemples`, `lire_exemple`, `essayer_scene` | aucun : des scènes de l'app, comment en écrire une, et ce que donne la sienne |

Aucun outil ne donne accès aux fichiers, aux prénoms, aux réglages ou aux autres sessions. Déduire une marque se fait dans l'app, pendant que le créateur attend : une IA reliée ne le propose pas.

Rien n'est gardé en mémoire entre deux appels. Si la conversation est coupée, l'IA suivante reçoit de nouveau ce qui n'a pas été rendu. Au troisième refus d'une même réponse, le travail est marqué en échec et la session continue.

## 4. Local, wifi et en ligne
- **Local** : l'IA parle au serveur local, par HTTP ou avec `recap --mcp <adresse>`. Rien n'est ouvert sur Internet.
- **Sur le wifi** : un autre appareil ouvre la même app, sur le port 8758. Rien ne passe par Internet
- **En ligne** : `cloudflared` donne une adresse HTTPS sans compte, différente à chaque ouverture. Qui a déjà une adresse à soi l'indique dans les réglages, et la fait mener au port 8757.

**Sécurité de l'adresse en ligne**
- L'interface n'est jamais accessible par là. Le tunnel mène à un second serveur, qui ne connaît que le MCP et les partages
- Un accès créé pour cet ordinateur ne marche pas en ligne, et l'inverse
- Accès protégé, révocable, avec une date de fin ; seule son empreinte est gardée dans la base
- Images désactivées par défaut
- Fermé par défaut, ouvert par le créateur, et refermé quand il quitte l'app
- Le code d'accès est dans l'adresse : elle se garde pour soi, et n'apparaît dans aucun journal de l'app
- Les liens de partage sont séparés : ils ne donnent accès qu'à une création

**Sécurité de l'accès par le wifi**
- Fermé par défaut, ouvert par le créateur. Il se ferme quand il quitte l'app, ou quand l'ordinateur change de réseau
- L'app écoute sur la seule adresse du réseau local, et pas sur celles d'un VPN ou de Docker. Le serveur de l'ordinateur, lui, reste sur `127.0.0.1`
- Sans accès, un appareil ne voit que la page où l'on donne le code
- Un code sert une fois, pendant 10 minutes, et change après 10 erreurs. Dans le QR code, il est après le `#` : le navigateur ne l'envoie pas en ouvrant la page
- L'appareil reçoit alors un cookie que ni un script ni un autre site ne peuvent utiliser. Les accès sont en mémoire : rien n'en reste d'une fois sur l'autre
- Les clés, les accès donnés à d'autres et l'arrêt de l'app restent sur l'ordinateur : ces routes portent `ICI` (`routes/commun.py`), et `tests/test_wifi.py` en tient la liste. **Une nouvelle route sensible doit le porter aussi**
- Pas de HTTPS : un certificat fait maison afficherait une alerte sur chaque téléphone. L'app prévient donc de ne pas l'ouvrir sur un wifi public

## 5. Reprise après un arrêt
- Une tâche est enregistrée en une fois ou pas du tout
- Une session donne régulièrement signe de vie. Sans nouvelles pendant 10 minutes, elle passe en pause et ses tâches en cours retournent en attente
- L'app demande au système de ne pas se mettre en veille pendant un calcul, si le système le permet

## 6. Fichiers et secrets
```
donnees/
├── recap.db
├── fichiers/<événement>/     originaux, jamais modifiés
├── extraits/<fichier>/       images tirées des vidéos
├── films/                    vidéos des visuels
├── musiques/                 morceaux ajoutés
├── modeles/                  modèles installés
├── adresse.json              l'adresse en ligne à soi, s'il y en a une
└── langue.json               la langue choisie dans les réglages
```
- Les clés d'API vont dans le trousseau du système, jamais dans la base
- Supprimer un événement supprime aussi ses fichiers. L'app montre avant ce qui sera perdu, dont les histoires qui en dépendent
- Sauvegarder = copier le dossier `donnees`, app fermée

## 7. Choix faits, et ce qui reste à vérifier
- Modèles locaux : YuNet (MIT) et SFace (Apache 2.0) pour les visages, MediaPipe (Apache 2.0) pour les expressions et les postures. Installés à la demande, avec vérification de leur empreinte. InsightFace et YOLO d'Ultralytics sont écartés : leurs licences comptent si l'app est distribuée
- Antigravity : pas de moteur `commande`, mais il peut être relié par MCP
- Reste à vérifier : ce que ChatGPT demande pour accepter un serveur MCP, et avec quels abonnements ; Windows et macOS

## 8. Ordre de construction
Tout fait partie de la première version, et tout est construit. L'ordre a servi à avoir vite quelque chose qui marche de bout en bout.

1. **Le fil complet** : base, dépôt, anecdotes, personnes et liens à la main, calculs, histoire par Claude Code, page simple
2. **Les liens automatiques** : visages, expressions, positions, relecture
3. **Le choix du modèle** : test de l'appareil, sessions, pause, changement en route, autres moteurs
4. **Les vidéos** : découpe en images, extrait dans le visuel, export MP4
5. **Le beau** : modèles de scène, marques, décors, musique
6. **L'extérieur** : MCP en ligne, liens de partage

**Après la fin de l'étape 1, montrer les récaps aux personnes concernées.** S'ils ne font pas rire, on retravaille les calculs et le guide avant d'aller plus loin.
