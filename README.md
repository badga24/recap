# Recap

Le récap de fin d'année façon Spotify, mais pour un groupe : une sortie entre amis, une association, une équipe.

On dépose des photos, des vidéos et des anecdotes. Recap relève ce qui s'y passe, compte, puis une IA raconte l'histoire de chaque personne et celle du groupe, à partir de faits vérifiables.

## Ce que ça fait
1. **Déposer** : photos, vidéos, documents et anecdotes d'un événement, avec les personnes présentes.
2. **Relever** : l'app trouve seule les visages, les expressions et les postures, sur ton ordinateur. Une IA de ton choix relève le reste, comme les activités. Tu donnes les prénoms, une fois par visage, et tu relis ce qui est douteux.
3. **Raconter** : l'app compte, puis une IA écrit une histoire par personne et une pour le groupe, dans le ton choisi. Chaque phrase garde ses sources.
4. **Mettre en images** : une page animée et une vidéo verticale, avec une identité visuelle et de la musique.
5. **Partager** : envoyer la vidéo ou la page, ou créer un lien valable quelques jours.

## Principes
- L'app et la base sont **sur ton ordinateur**.
- Les modèles relèvent des faits sans interpréter. L'interprétation vient seulement au moment de raconter.
- Le modèle est au choix à chaque étape : local, Claude Code, Codex, ou une IA en ligne.
- Les prénoms ne sont pas envoyés aux modèles, et rien n'est partagé sans relecture.

## Télécharger
La dernière version, sans rien installer d'autre :
- **Windows** : [`recap.exe`](https://github.com/badga24/recap/releases/latest/download/recap.exe), puis double-clique dessus. Il n'est pas signé : si Windows le bloque, clique sur **Informations complémentaires**, puis **Exécuter quand même**.
- **Linux** : [`recap-linux.tar.gz`](https://github.com/badga24/recap/releases/latest/download/recap-linux.tar.gz). Décompresse-le, puis double-clique sur `recap`.

Sur Mac, lance-le depuis le code. Toutes les versions sont dans les [Releases](https://github.com/badga24/recap/releases).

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
Sous Windows, remplace `.venv/bin/` par `.venv\Scripts\`.

L'app s'ouvre dans le navigateur, sur `http://127.0.0.1:8756`. Fermer l'onglet ne l'arrête pas : pour ça, il y a le bouton **Couper l'app**.

## Choisir les modèles
Tout se règle dans **Réglages** : les visages dans **Reconnaître les visages**, et toute IA dans **Relier ton IA**, par une app de ton ordinateur, une clé ou un lien en ligne. Il en faut un qui regarde les photos et un qui écrit ; le même peut faire les deux.

| Modèle | Ce qu'il fait | Ce qu'il faut |
|---|---|---|
| Visages, MediaPipe | visages, expressions et postures, sans rien envoyer | un clic sur **Télécharger**, dans un événement (52 Mo en tout). Ensuite, tout se fait seul |
| Claude Code, Codex | tout | l'app installée et connectée à ton compte |
| Ollama, LM Studio | selon le modèle | le logiciel ouvert sur ton ordinateur |
| Claude, OpenAI, Mistral ou un service compatible | selon le modèle | ta clé, gardée dans le trousseau du système |
| Ton IA reliée par MCP | tout, dans ta propre conversation | dans **Relier ton IA** : **Une autre app (MCP)** sur ton ordinateur, ou **Un lien en ligne** |

Une IA reliée a plusieurs modèles, et tu choisis lequel à chaque étape. Recap en connaît d'avance pour Claude, Codex, OpenAI et Mistral. S'il en manque un, **Ajouter un modèle** dans **Relier ton IA** suffit : donne son nom exact.

Sans aucune IA, on peut relever les liens à la main, et la mise en images se fait par l'app. Seule l'écriture des histoires demande un modèle.

## Pour aller plus loin
- **Ce que l'app repère** : dans les **Réglages**, vois tout ce qu'elle cherche, renomme un mot, dis quand le noter ou ne le repère plus. Décris aussi ce que l'IA doit chercher en plus, par exemple qui porte un déguisement, puis lance-le depuis l'analyse d'un événement.
- **L'apparence**, claire, sombre ou comme ton ordinateur, se choisit aussi dans les **Réglages**. Ton navigateur la retient.
- **La langue**, français ou anglais, se choisit en bas des **Réglages**. Elle vaut pour l'app et pour les prochaines histoires ; celles déjà écrites ne changent pas.
- **La vidéo** demande Chrome, Chromium, Edge ou Brave sur l'ordinateur. Compte quelques minutes pour une minute de film.
- **Sur un autre appareil** du même wifi, téléphone, tablette ou ordinateur : dans les **Réglages**, ouvre l'accès, puis scanne le QR code ou ouvre l'adresse affichée. Tu y retrouves toute l'app, et tu peux y déposer des photos. Rien n'est chiffré sur le wifi : fais-le chez toi, pas sur un wifi public. L'accès se ferme quand tu coupes l'app. Si la page ne s'ouvre pas, laisse passer le port 8758 dans le pare-feu.
- **L'adresse en ligne** sert aux liens de partage et aux IA en ligne. Elle demande [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/), ou une adresse à toi qui mène au port 8757. Elle est fermée tant que tu ne l'ouvres pas.

## Fabriquer le programme cliquable
```bash
.venv/bin/python scripts/construire.py
```
Le programme `recap` arrive à la racine du projet, avec le logo : double-clique dessus. Il contient une copie de l'app : refabrique-le après un changement du code. Sous Linux, `--raccourci` l'ajoute au menu des applications.

Il se fabrique pour le système où tu lances la commande. À chaque version, GitHub le fabrique pour Linux et Windows, et le met dans les [téléchargements](#télécharger).

## Travailler sur le code
```bash
.venv/bin/python scripts/dev.py
```
Une seule commande lance le serveur et l'interface, et ouvre l'app sur http://127.0.0.1:5173. L'interface se met à jour toute seule, et le serveur redémarre quand son code change. Ctrl+C arrête tout. Coupe d'abord l'app si elle tourne déjà. Un appareil relié par le wifi voit l'interface construite, pas celle en cours de travail : relance `npm --prefix interface run build` pour la mettre à jour.

L'app s'ouvre sur tes vraies données. Pour des essais, choisis [un autre dossier](#où-vont-tes-données).

## Tests
```bash
.venv/bin/python -m pytest
```

## Se repérer

| Dossier | Contenu |
|---|---|
| [`conception/`](conception/architecture.md) | l'architecture, les contrats, les calculs, la base et les écrans |
| [`docs/`](docs/image-de-marque.md) | l'image de marque de l'app : caractère, voix, allure |
| [`liens.md`](liens.md) | ce que l'app sait relever |
| `guides/`, `marques/` | les tons et les identités visuelles. Les tons traduits sont dans `guides/en/` |
| `lecteur/` | la page animée, ses musiques, des exemples de scènes, et les polices, dont celles de l'app |
| `src/recap/` | le serveur (Python, FastAPI, SQLite) |
| [`interface/`](interface/README.md) | l'interface (React, Vite), ses couches, ses domaines et sa bibliothèque de composants |
| `contributeurs/` | la liste des contributeurs et leurs photos |
| `scripts/` | lancer l'app pour travailler dessus, fabriquer le programme, les musiques, préparer les photos des contributeurs, vérifier la version, mesurer la relecture |
| `tests/` | les tests |

## Où vont tes données
Dans le dossier de données de ton système (`~/.local/share/recap` sous Linux), jamais dans le dépôt. Pour en utiliser un autre, par exemple pour des essais :

```bash
RECAP_DONNEES=/chemin/vers/un/dossier .venv/bin/recap
```

## Contribuer
Tout passe par une branche et une PR vers `dev`. `master` contient la dernière version publiée. Les règles sont dans [`CLAUDE.md`](CLAUDE.md).

Dans ta première PR, ajoute-toi à [`contributeurs/liste.json`](contributeurs/liste.json) : l'app affiche cette liste dans Réglages → À propos.

| Champ | Contenu |
|---|---|
| `nom` | le nom à afficher |
| `github` | ton compte GitHub |
| `linkedin` | facultatif : l'adresse de ton profil. Sans elle, ton nom mène à ton compte GitHub |
| `depuis` | la date de ta première contribution, `AAAA-MM-JJ`. La liste s'affiche dans cet ordre |

Pour choisir ta photo, par exemple celle de ton profil LinkedIn, dépose-la dans `contributeurs/photos/`, au nom de ton compte GitHub (`moncompte.jpg` ou `.png`). Sinon, ce sera celle de ton compte GitHub. Dans les deux cas, lance ensuite :
```bash
.venv/bin/python scripts/photos_contributeurs.py
```

## Licence
[MIT](LICENSE) pour le code et les musiques. Le reste garde sa licence :
- les polices de `lecteur/polices/` : SIL Open Font License, jointe à chacune
- `@material/material-color-utilities`, pour les palettes : Apache 2.0
- les modèles installés à la demande : YuNet (MIT), SFace et MediaPipe (Apache 2.0)
