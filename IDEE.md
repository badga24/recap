# Recap

**En une phrase :** le récap de fin d'année façon Spotify ou chess.com, mais pour un groupe de personnes.

## D'où vient l'idée
Des applications qui font des récaps de fin d'année. Faire la même chose de façon plus souple. Il s'agit de s'amuser en premier lieu.

## Problème
Aujourd'hui, le récap ne se fait tout simplement pas. À la limite, c'est une réunion de fin d'année qui ne dit rien de pertinent.

## Pour qui
Tout groupe, avec un seul événement ou plusieurs : une sortie entre amis comme les rencontres d'une organisation au cours de l'année.

## L'expérience
1. Une personne crée un groupe et ajoute les autres
2. Chacun peut déposer, s'il le veut, des photos, des vidéos et des anecdotes ; on peut aussi fournir des rapports de séance
3. On met des noms sur les visages
4. L'IA arrange le tout, avec un ton au choix : sérieux, personnel, etc.
5. Le créateur du groupe reçoit tout : le récap du groupe et celui de chaque membre
6. Chaque récap est une page web qui se regarde comme une vidéo : une suite de petites illustrations ou vidéos

**Plus tard, peut-être :** une interface pour remplir soi-même.

## Le ton
> « Il y a souvent des photos de toi en train de manger, est-ce que tu es sûr que tu es là pour aider le club ? 😆 »

> « Toujours prêt à défendre ses idées, tu as souvent pris la parole. »

La recette : un détail vraiment observé, puis une taquinerie ou un compliment.

## Comment ça marche
1. **Relever** : des modèles créent des liens entre les personnes et les photos, vidéos ou textes. « Karim sourit, photo 12 ». Sans interpréter
2. **Relire** : le créateur nomme les visages et confirme les liens incertains
3. **Compter** : l'app en tire des constats chiffrés ; l'IA peut demander un calcul de plus
4. **Raconter** : un modèle écrit l'histoire de chaque personne, puis celle du groupe, selon un guide de ton
5. **Montrer** : un modèle met en scène, l'app assemble la page animée et la vidéo, selon une marque visuelle

Chaque étape peut être refaite par un autre modèle, local ou en ligne, avec d'autres indications. Tout est versionné.

Principe : le plus de travail possible à l'algorithme, l'IA raconte à partir de faits vérifiables. Les modèles ne reçoivent pas les prénoms.

## Première version
- Un ou plusieurs événements par récap
- Photos, vidéos, documents et anecdotes
- Une app sur l'ordinateur du créateur, seul utilisateur
- Test de l'appareil, puis choix du modèle à chaque étape : local, Claude Code, Codex, ou IA en ligne par MCP
- Un récap de groupe et un par personne, en page animée et en vidéo
- Le créateur relit et choisit de partager ou non

**Ensuite :** un lien pour que d'autres déposent leurs photos, et la gestion des personnes qui refusent d'apparaître.

## Les documents

| Sujet | Fichier |
|---|---|
| Types de lien | `liens.md` |
| Base de données et ses tests | `conception/schema.sql`, `conception/test_schema.py` |
| Créer les liens | `conception/contrat-liens.md` |
| Calculer | `conception/calculs.md` |
| Raconter | `conception/contrat-raconter.md`, `guides/` |
| Créer le visuel | `conception/contrat-visuel.md` |
| Marque visuelle | `conception/marque.md`, `marques/` |
| Écrans | `conception/ecrans.md` |
| Technique et ordre de construction | `conception/architecture.md` |

## Faisabilité (à vérifier par le test)
- Compter et encadrer les visages : fiable, sauf visages petits, flous ou de profil
- Regrouper une même personne : bon, avec des erreurs à corriger à la main
- Sourire, scène : bon ; une émotion réelle ne se lit pas de façon sûre sur un visage
- Geste d'une personne précise dans un groupe : incertain ; piste : numéroter les visages sur l'image, puis interroger le modèle sur chaque numéro

## Risques
- Des textes tièdes : le plus gros risque
- Trop peu de matière pour une personne peu photographiée : demander une anecdote
- Un projet qui gonfle : simplifier les animations et l'interface de correction, jamais les textes

## Prochaine action
Tester dans cet ordre, avec de vraies photos :
1. **Les histoires** : décrire à la main 20 photos et 3 anecdotes, l'IA écrit les récaps. Est-ce que ça fait rire les personnes concernées ?
2. **Les photos** : l'IA remplit-elle ces descriptions toute seule ? Visages trouvés, regroupements justes, gestes attribués à la bonne personne
3. **L'outil** : le construire seulement si les deux premiers tests sont concluants

## À décider
- Comment prévenir les personnes photographiées, tant que l'app ne gère pas les refus

## Contributeurs
Piste : des tons (commentateur sportif, documentaire animalier, discours de président) et des modèles de scènes, faciles à ajouter sans connaître tout le code.
