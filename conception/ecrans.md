# Les écrans

Une seule personne utilise l'app : le créateur, sur son ordinateur ou sur un autre appareil du même wifi. On peut entrer et sortir de chaque étape à tout moment, rien n'oblige à finir la précédente.

Tous les écrans ont la même largeur, celle de l'accueil. Elle se règle à un seul endroit : `interface/src/app/App.tsx`.

```
Accueil ─► Événement ─► Analyse ─► Personnes ─► Relecture ─► Récap ─► Partage
   │           │                                               │
   │           └── fichiers, anecdotes                         └── histoire, visuel
   └── Signature
Réglages : IA reliées, signature, tons, repérer autre chose, reconnaissance des visages, sur un autre appareil, apparence, langue ─► Tes données et les IA
```

## 1. Accueil
Pensé d'abord pour un ordinateur portable : des rangées sur toute la largeur, l'une sous l'autre.

- **Les événements d'abord**, chacun avec sa première photo, puis une carte à plat pour en **ajouter** un. Les récaps et les sessions en cours viennent ensuite. Au-delà de sept événements, les autres s'affichent à la demande
- **Les personnes**, après les récaps : une rangée avec celles qu'on voit le plus, et un lien vers tout le monde (écran 4)
- **En dernier** : **ta signature** (écran 11), avec son aperçu à côté du texte. Elle ne sert qu'au moment de faire un récap. Tant qu'il n'y en a pas, on essaie les modèles livrés et on part de l'un d'eux
- En haut : les réglages, en icône

Au premier lancement, l'app teste l'appareil (écran 9), puis propose de créer un événement.

**Un événement est la matière, un récap est un résultat.** Un événement vit : on y ajoute des fichiers et des anecdotes quand on veut. Un récap se fait à partir d'un ou plusieurs événements, et un événement peut servir à plusieurs récaps.

## 2. Événement
D'abord ce qu'on veut savoir de lui, puis sa matière :

- Nom, dates
- **Qui était là** : une seule liste, avec le visage de chacun et son nombre d'images ici. Les personnes reconnues sur les photos et celles ajoutées à la main y sont ensemble. S'il reste des visages sans nom, un lien y mène
- **Dans ces récaps** : ceux qui racontent cet événement, et **Faire un récap**, où il est déjà coché
- Zone de dépôt : photos, vidéos, documents. Les doublons sont signalés
- Anecdotes : un texte, les personnes concernées, qui la raconte
- Sujets à éviter, habitudes et choses à savoir : ils passent avant le ton
- Une vidéo donne des images, un document des passages : on les relève comme une photo ou une anecdote

Une anecdote sans événement s'ajoute depuis la fiche d'une personne.

## 3. Analyse
Le tableau de bord du travail. Une ligne par famille de liens :

| Famille | Avancement | Modèle | |
|---|---|---|---|
| Expressions | 84 sur 120 | MediaPipe, environ 1 min | Pause |
| Activités | 0 sur 120 | à choisir | Lancer |

- Choisir le modèle par famille, et par type de matière : photos, vidéos, textes
- Les liens ajoutés par le créateur viennent en dernier, marqués « sur mesure »
- Mettre en pause, arrêter, **confier le reste à un autre modèle**
- Écarter une session dont les résultats sont mauvais
- Avant tout envoi en ligne : ce qui part, vers qui, et un aperçu masqué

## 4. Personnes
- Les visages regroupés : nommer, fusionner deux groupes, en séparer un, ignorer un inconnu
- **Tout le monde**, depuis l'accueil : visage, nom, nombre d'événements et d'images
- La fiche d'une personne : ses événements, ses récaps, son **album** et ses anecdotes. Prénom, surnoms et accord se modifient sur place, sans passer par un événement
- Ajouter quelqu'un à la main sur une photo

## 5. Relecture
Une question à la fois, au clavier ou au doigt : « Karim danse ? » **Oui, non, corriger, passer.** Les liens trouvés par plusieurs modèles d'abord. On peut s'arrêter quand on veut.

Sur chaque photo, on peut aussi voir et corriger tous les liens.

## 6. Récap : l'histoire
- Titre, événements couverts, ton, modèle
- Une colonne par histoire : le groupe et chaque personne. Celles qui manquent de matière demandent une anecdote
- Pour chaque scène : le texte, ses sources, ses photos, les signalements
- Garder, modifier, refaire une scène ou tout, comparer deux versions
- Ce qui est arrivé depuis : « 12 photos et 1 anecdote depuis ce récap », aussi sur sa carte et sur la page de l'événement. Ce n'est pas « à revoir » : rien n'est faux, et le créateur décide

## 7. Récap : le visuel
- Marque, modèle, décors dessinés ou non, musique
- Aperçu de la page, scène par scène
- Changer une photo, un modèle de scène ou une durée à la main
- Les créations « à revoir » sont marquées, avec la raison

## 8. Partage
- **Télécharger** la vidéo ou la page : le plus simple, et ça marche l'ordinateur éteint
- **Créer un lien** : fonctionne seulement si l'ordinateur est allumé et connecté. Durée limitée, coupure en un clic
- Un partage par histoire : Karim ne reçoit pas celui de Léa par erreur

L'app rappelle que la personne qui reçoit peut le transmettre.

## 9. Appareil et modèles
- Mémoire, processeur, carte graphique, place sur le disque
- **Essai sur 3 photos** : temps réel par modèle, et estimation pour l'événement
- Verdict simple pour chaque modèle : **rapide, lent mais possible, trop lourd**
- Installer ou retirer un modèle, avec sa taille

## 10. Connexions
- **Apps sur cet ordinateur** : Claude Code, Codex, Antigravity. L'app détecte celles qui sont installées et propose de les relier
- **IA en ligne** : créer une adresse protégée pour ChatGPT ou une autre
- Pour chacune : voir les images ou non, écrire ou non, dernière activité, couper

Avertissement affiché pendant une session : « Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : la session reprendra. »

**Sur un autre appareil** : un bouton pour ouvrir l'accès par le wifi, puis un QR code, et l'adresse avec son code pour qui ne peut pas scanner. Dessous, les appareils connectés, chacun avec **Couper**. Sur l'autre appareil, ce qui se fait seulement sur l'ordinateur n'est pas proposé.

## 11. Signature
La façon qu'a le créateur de laisser sa signature personnelle sur ses récaps : on y accède depuis l'accueil. Dans le code et les autres documents, c'est une **marque**. Les nouveaux visuels portent la sienne d'office.

Une seule page, dans l'ordre où on s'en sert : d'où on part, puis ce qu'on retouche. En haut à droite, **Enregistrer** reste à l'écran quand on descend.

- **Ambiance** : un texte libre, et « Demander à l'IA » juste dessous. L'écran dit ce qu'elle a changé, et ce qu'elle a gardé parce que le créateur l'avait choisi lui-même. À côté, **Partir d'un modèle** ouvre une fenêtre : un modèle remplit toute la page, et on peut annuler
- **Mise en scène et dessins** : l'univers, ce qu'on dessine autour, ce qu'il faut éviter. Toujours visible, car le résultat en dépend. L'écran le dit quand les dessins sont coupés, et propose de les activer
- **Couleurs** : en choisir une à trois, ou prendre celles d'une photo. Au même endroit : le **fond** (clair, sombre, ou une couleur à soi), la palette, et le résultat
- **Style** : d'abord ce qui se voit partout (texte, espace, matière). Puis quatre **aperçus** côte à côte, avec leurs choix juste dessous : titres, photos, formes et décors, mouvement. Celui du mouvement se joue quand on y touche. Chaque réglage montre tous ses choix, et le passage du texte qui l'explique
- Nom, dupliquer et supprimer en bas, loin d'Enregistrer

## 12. Repérer autre chose
Dans les réglages : ce que le créateur veut faire chercher en plus de `liens.md`, avec ses mots. Une demande sert à tous ses événements, et se lance ou non à chaque analyse.

- **Deux façons de créer**, avec une bascule. **Avec l'IA** : le créateur écrit ce qu'il veut, elle répond avec une fiche, et il précise en lui répondant. Le choix de l'IA est sous le champ. **Moi-même** : seulement les champs de la fiche. Ce qui est rempli reste en passant de l'un à l'autre
- **Tester**, au bout de la ligne du titre, dès qu'une demande existe : on coche les demandes, on ajoute des photos ou un texte, et ce que l'IA trouve s'affiche sous chacun, demande par demande. Rien n'est gardé
- **La règle** : quand le noter, quand ne pas le noter, et ce qu'il faut préciser (« dis lequel », « dis avec qui »). Elle part telle quelle vers le modèle, noms masqués
- Où chercher (photos ou textes), au sujet d'une personne ou du tout. Ces choix sont figés dès que la demande a servi
- **Son nom**, en premier : quelques mots lus après un prénom dans la relecture et les histoires. L'exemple dessous montre la phrase pendant qu'on écrit. S'il est déjà pris, l'app dit si c'est par elle ou par une autre demande
- À confirmer dans la relecture, sauf choix contraire

## Choisir une IA
Partout où une IA se choisit, **la dernière utilisée pour ce travail** est proposée d'avance. À défaut, un modèle spécialisé de l'app, puis la dernière utilisée pour un travail voisin, puis un modèle qui reste sur l'ordinateur. Une IA qui n'a jamais reçu de photos n'est pas proposée pour en recevoir : la première fois, c'est toujours un choix. La règle est dans `sessions.par_defaut`.

## États à prévoir partout
Vide, en cours, terminé, en erreur avec quoi faire, et « à revoir ».

## Couper l'app
En haut de chaque écran. L'app tourne en arrière-plan, même l'onglet fermé : un message dit ce qui s'arrête, et demande confirmation.
