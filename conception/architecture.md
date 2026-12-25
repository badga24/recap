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
| `web` | les écrans |
| `matiere` | dépôt, découpe des vidéos et des textes, doublons |
| `groupe` | personnes, participants, anecdotes |
| `masque` | remplacer les noms par des variables, et l'inverse. **Rien ne part vers un modèle sans passer par lui** |
| `sessions` | file d'attente, pause, reprise, changement de modèle |
| `moteurs` | un adaptateur par modèle |
| `contrats` | formats et vérifications |
| `calculs` | moments, constats, `croiser` |
| `marques` | réglages déduits, vérification des contrastes ; la palette est calculée dans l'interface |
| `mise_en_scene`, `visuels` | quelle scène montrer comment |
| `page`, `films` | la page HTML (`lecteur/`) et la vidéo |
| `connexions` | MCP, adresse en ligne, partage |

## 2. Les moteurs
Tous offrent la même chose : dire ce qu'ils savent faire, traiter une tâche, s'arrêter.

| Genre | Fonctionnement | Qui lance |
|---|---|---|
| `local` | le modèle tourne dans l'app | l'app |
| `commande` | l'app démarre Claude Code ou Codex, déjà installé et connecté | l'app |
| `mcp` | l'IA vient chercher le travail | l'utilisateur, dans son IA |
| `api` | l'app appelle un service avec la clé du créateur | l'app |

Pour `mcp`, l'app prépare la session et affiche une phrase à copier : « Continue la session 12 de Récap ». L'IA utilise alors `prochaines_taches` et `rendre_liens`, ou les outils de l'histoire et du visuel.

## 3. Outils MCP

| Outil | Contrat |
|---|---|
| `voir_session` | ce qu'il y a à faire, et où ça en est |
| `prochaines_taches`, `rendre_liens` | `lier/1` |
| `commencer_histoire`, `croiser`, `rendre_histoire` | `raconter/1` |
| `commencer_mise_en_scene`, `rendre_mise_en_scene` | `mettre_en_scene/1` |
| `commencer_marque`, `rendre_marque` | `deduire_marque/1` |

Aucun outil ne donne accès aux fichiers, aux prénoms, aux réglages ou aux autres sessions.

## 4. Local et en ligne
- **Local** : l'IA démarre un petit programme MCP sur l'ordinateur, qui parle au serveur local. Rien n'est ouvert sur Internet.
- **En ligne** : un tunnel donne une adresse HTTPS fixe. Une adresse fixe demande en général un compte chez le fournisseur du tunnel.

**Sécurité de l'adresse en ligne**
- L'interface n'est accessible que depuis l'ordinateur. Le tunnel n'expose que le MCP et les partages
- Accès protégé, révocable, avec une date de fin ; seule son empreinte est gardée dans la base
- Images désactivées par défaut
- Fermé par défaut, ouvert le temps d'une session
- Les liens de partage sont séparés : ils ne donnent accès qu'à une création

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
└── modeles/                  modèles installés
```
- Les clés d'API vont dans le trousseau du système, jamais dans la base
- Supprimer un événement supprime aussi ses fichiers. L'app montre avant ce qui sera perdu, dont les histoires qui en dépendent
- Sauvegarder = copier le dossier `donnees`, app fermée

## 7. À vérifier au moment de coder
- Licences : les modèles d'InsightFace et YOLO d'Ultralytics ont des conditions qui comptent si l'app est distribuée
- Choisis pour la première version, installés à la demande avec vérification de leur empreinte : YuNet (MIT) et SFace (Apache 2.0) pour les visages, MediaPipe (Apache 2.0) pour les expressions et les postures
- Options exactes de Claude Code et Codex en ligne de commande, et conditions d'usage des abonnements
- Existence d'un mode comparable pour Antigravity
- Mode de connexion exigé par ChatGPT, et abonnements qui l'acceptent

## 8. Ordre de construction
Tout fait partie de la première version. L'ordre sert à avoir vite quelque chose qui marche de bout en bout.

1. **Le fil complet** : base, dépôt, anecdotes, personnes et liens à la main, calculs, histoire par Claude Code, page simple
2. **Les liens automatiques** : visages, expressions, positions, relecture
3. **Le choix du modèle** : test de l'appareil, sessions, pause, changement en route, autres moteurs
4. **Les vidéos** : découpe en images, extrait dans le visuel, export MP4
5. **Le beau** : modèles de scène, marques, décors, musique
6. **L'extérieur** : MCP en ligne, liens de partage

**Après la fin de l'étape 1, montrer les récaps aux personnes concernées.** S'ils ne font pas rire, on retravaille les calculs et le guide avant d'aller plus loin.
