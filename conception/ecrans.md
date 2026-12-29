# Les écrans

Une seule personne utilise l'app : le créateur, sur son ordinateur ou sur un autre appareil du même wifi. On peut entrer et sortir de chaque étape à tout moment, rien n'oblige à finir la précédente.

Tous les écrans ont la même largeur, celle de l'accueil. Elle se règle à un seul endroit : `interface/src/app/App.tsx`.

```
Accueil ─► Événement ─► Récap ─► Partage
   │           │           │
   │           │           └── histoire, visuel
   │           └── fichiers, étapes à faire, personnes, relecture, anecdotes
   └── Signature
Réglages : IA reliées, signature, scènes, tons, repérer autre chose, reconnaissance des visages, sur un autre appareil, apparence, langue ─► Tes données et les IA
```

## 1. Accueil
Pensé d'abord pour un ordinateur portable.

- **Les récaps en premier**, tous sur une seule ligne qui défile de gauche à droite, le dernier créé d'abord. Chacun a pour couverture jusqu'à quatre de ses photos, arrangées ensemble : d'abord celles que ses histoires racontent, et d'événements différents quand il y en a. On le distingue ainsi d'un événement, qui n'en montre qu'une
- **La couverture porte la signature** : ses couleurs, ses coins, sa façon de montrer les photos. Celle du dernier visuel du récap, car changer de signature ne touche pas à ce qui est déjà fait ; sinon celle du moment ; sinon les couleurs de l'app
- **Les événements** en dessous, tous dans une grille qui descend aussi loin qu'il faut, chacun avec sa première photo. La carte à plat pour en **ajouter** un ouvre la grille : on la trouve sans descendre
- **Entre les deux**, seulement ce qui ne reste pas : les sessions en cours, et les options de l'app encore à remplir
- **Les personnes**, après les événements : une rangée avec celles qu'on voit le plus, et un lien vers tout le monde (écran 4)
- **En dernier** : **ta signature** (écran 11), avec son aperçu à côté du texte. Elle ne sert qu'au moment de faire un récap. Tant qu'il n'y en a pas, on essaie les modèles livrés et on part de l'un d'eux
- En haut : les réglages, en icône

Au premier lancement, l'app teste l'appareil (écran 9), puis propose de créer un événement.

**Un événement est la matière, un récap est un résultat.** Un événement vit : on y ajoute des fichiers et des anecdotes quand on veut. Un récap se fait à partir d'un ou plusieurs événements, et un événement peut servir à plusieurs récaps.

## 2. Événement
Tout tient sur **un seul écran**, sans onglets, dans l'ordre où on s'en sert.

- **En haut** : son nom, ses dates, un crayon pour les corriger
- **Faire un récap**, juste dessous : une bannière sur toute la largeur, avec des motifs tirés du logo et le bouton principal de l'écran au milieu. Elle ouvre la création d'un récap (écran 6), où l'événement est déjà coché. Elle n'est là que si au moins une histoire a assez de matière, avec la même règle que l'écran du récap. Quand ça le devient sous les yeux du créateur, elle se déplie et ses motifs jaillissent ; s'il est plus bas dans l'écran, un bouton l'y emmène
- **Les photos, vidéos et documents** : deux lignes qui défilent de gauche à droite, dans l'ordre du temps. Toutes les cartes ont la même hauteur, et chacune la largeur de sa photo : rien n'est coupé. On en dépose n'importe où dans la section, les doublons sont signalés. Toucher une carte ouvre la photo en grand, avec tous ses liens (écran 5)
- **Préparer le récap**, juste dessous : ce qui reste à faire, en boîtes sur une ligne (écran 3), puis **À confirmer**, ce dont les modèles ne sont pas sûrs (écran 5), juste au-dessus de ce qui est déjà fait. Cette partie disparaît quand il n'y a plus de question
- **Qui était là** : une ligne qui défile (écran 4). Absente tant que personne n'a été trouvé
- **Dans ces récaps** : ceux qui racontent cet événement

**Les anecdotes n'ont pas de section** : chacune reste attachée à ce qu'elle raconte. Un **« + »** sur chaque photo, document et personne sert à en écrire une. Dès qu'il y en a, leur nombre est juste sous le « + ». Au survol, les deux boutons se rangent côte à côte, et le nombre ouvre les anecdotes. On peut ajouter d'autres personnes concernées, et dire qui la raconte. Une anecdote qui a perdu sa photo et ses personnes reste accessible sous le titre.

Une vidéo donne des images, un document des passages : on les relève comme une photo ou une anecdote. Une anecdote sans événement s'ajoute depuis la fiche d'une personne.

## 3. Préparer le récap
Une ligne de boîtes sur l'écran de l'événement, sans fenêtre. Chacune dit à quoi elle sert, où elle en est, et porte son bouton. Toutes sont conseillées : elles donnent de quoi raconter.

**Détection automatique**, la première. Elle trouve les personnes, leurs positions, leurs expressions, leurs postures et leurs gestes, avec les petits modèles de l'app. Rien ne quitte l'ordinateur.
- Elle se lance **toute seule** dès qu'il y a des photos, et pour celles qu'on ajoute ensuite. Coupée avec l'app, elle reprend seule
- S'il manque un modèle, la boîte le dit et propose de le **télécharger** sur place, avec sa taille
- On peut la mettre en pause. Une photo illisible est laissée de côté

**Les autres étapes** demandent une IA : activités, relations, scène, textes, puis ce que le créateur a demandé de repérer.
- **Un seul modèle à choisir** pour toutes, au-dessus des boîtes. La liste les range par fournisseur. Pour en ajouter un, un lien mène aux réglages : ce n'est pas l'endroit pour un formulaire
- Lancer une étape, ou **toutes à la fois** : chaque photo n'est alors envoyée qu'une fois
- Avant tout envoi en ligne : ce qui part, vers qui, et un exemple exact
- Le travail lancé se suit sous les boîtes : mettre en pause, arrêter, **confier le reste à un autre modèle**
- Écarter une session dont les résultats sont mauvais, dans « Déjà fait »

## 4. Personnes
**Dans un événement**, une seule ligne, **ceux qui n'ont pas de nom en premier**. Le nom s'écrit directement sous le visage, et « Entrée » passe au suivant.

- **Personne n'est ajouté sans photo.** Quelqu'un que l'app n'a pas vu s'ajoute en ouvrant une photo où on le voit
- La photo montrée vient toujours de cet événement, même si la personne est aussi dans d'autres
- Un nom déjà dans Recap est cette personne-là : on ne crée pas de double. L'app propose aussi « C'est Karim » quand un visage lui ressemble
- Écrire le même nom sous deux visages les réunit. Toucher un visage montre tous les siens : on en sépare ceux qui sont à quelqu'un d'autre
- Corriger le nom de quelqu'un qu'on voit aussi ailleurs : l'app demande s'il faut le corriger partout, ou si c'est quelqu'un d'autre
- Celui qu'on ne voit plus sur aucune photo après une correction quitte l'événement
- Ignorer un inconnu, et revenir dessus

**Tout le monde**, depuis l'accueil : visage, nom, nombre d'événements et d'images. La fiche d'une personne : ses événements, ses récaps, son **album** et ses anecdotes. Prénom, surnoms et accord se modifient sur place, sans passer par un événement.

## 5. Relecture
Une rangée dans « Préparer le récap », une question par carte : « Karim danse ? » **Oui, non, corriger.** La photo est là, avec un cadre sur la personne. Les liens trouvés par plusieurs modèles d'abord. On peut s'arrêter quand on veut : ce qui n'est pas confirmé n'est pas utilisé.

Sur chaque photo, on peut aussi voir et corriger tous les liens, et dire qui y est.

## 6. Récap : l'histoire
- **Créer un récap** a son écran, ouvert depuis l'accueil ou depuis un événement. Venu d'un événement, il est déjà coché, son nom est proposé comme titre, et annuler y ramène. Dans l'ordre : le titre, ce qu'il ne faut pas dire, puis la grille des événements. **Enregistrer** reste à l'écran quand on descend
- **Écrire les histoires**, sur l'écran du récap. Dans l'ordre :
  - **Pour qui** : une carte par histoire, avec le visage de chacun, et plusieurs visages pour le groupe. Celles qui restent à écrire sont déjà cochées
  - **Sur quel ton** : une carte par ton, avec sa voix en une phrase et un exemple. C'est souvent ici qu'on découvre les tons, sans être passé par les réglages. La dernière carte sert à **écrire le sien** : qui raconte, ce qu'il faut faire ou éviter, une phrase d'exemple. Il est choisi aussitôt, et rejoint les autres dans les réglages
  - Des indications et le modèle
- Dès qu'une histoire est écrite, ce formulaire se range derrière un bouton : on vient d'abord lire
- **Ce qu'il ne faut pas dire** : demandé en créant le récap, un sujet par ligne. Seulement ce qu'on veut taire ; ce qu'on veut voir raconté est une anecdote. Il passe avant le ton, et une histoire qui en parle quand même est signalée
- Une colonne par histoire : le groupe et chaque personne. Celles qui manquent de matière demandent une anecdote
- Pour chaque scène : le texte, ses sources, ses photos, les signalements
- Garder, modifier, refaire une scène ou tout, comparer deux versions
- Ce qui est arrivé depuis : « 12 photos et 1 anecdote depuis ce récap », aussi sur sa carte et sur la page de l'événement. Ce n'est pas « à revoir » : rien n'est faux, et le créateur décide

## 7. Récap : le visuel
- **La première fois**, trois questions : quelle allure, quelle musique, qui met en scène. Chaque signature est montrée par une vraie page de récap en petit, et chaque morceau s'écoute sans être choisi. L'app met en scène aussitôt ; une IA le fait en quelques minutes
- **Ensuite, l'aperçu reste à l'écran** pendant qu'on règle le reste. Juste dessous, ce qu'on emporte : la vidéo d'abord, puis la page
- **Les scènes** : en toucher une la montre dans l'aperçu. On change sur place sa présentation, ses photos, sa durée et son arrivée, puis on applique. Les scènes que le créateur a gardées (écran 13) sont parmi les présentations
- **L'allure et la musique** se changent sans toucher aux scènes. Refaire toute la mise en scène et partager par un lien sont repliés, plus bas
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
- **Fournisseur et modèle** : une IA reliée est un fournisseur, et chacun montre sa liste de modèles. Claude Code et Claude avec une clé sont deux fournisseurs. L'app en connaît d'avance ; **Ajouter un modèle** sert à ceux qu'elle ne connaît pas encore, avec leur nom exact, et s'ils regardent les images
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
- **Tes motifs** : dire ce qu'on veut voir au fond de ses récaps, choisir qui le dessine, et regarder le résultat dans les aperçus. On retire un motif raté, ou tous pour revenir aux formes de l'app. Ils sont gardés tout de suite, sans Enregistrer : le dessin peut finir alors qu'on a quitté la page
- **Style** : d'abord ce qui se voit partout (texte, espace, matière). Puis quatre **aperçus** côte à côte, avec leurs choix juste dessous : titres, photos, formes et décors, mouvement. Celui du mouvement se joue quand on y touche. Chaque réglage montre tous ses choix, et le passage du texte qui l'explique
- Nom, dupliquer et supprimer en bas, loin d'Enregistrer

## 12. Ce que l'app repère
Dans les réglages, une seule liste, groupe par groupe : ce qui est livré dans `liens.md` et ce que le créateur ajoute. Il n'a pas à savoir d'où vient un mot pour s'en servir ; les siens sont seulement en couleur. Toucher un mot l'ouvre.

**Un lien livré** : le renommer, ne plus le repérer, ou revenir à la version de l'app.
- **Son nom** est celui de l'app et des histoires. Le modèle qui regarde les photos reçoit toujours le nom livré : le sens ne bouge pas
- **Désactivé**, il n'est plus proposé, demandé en relecture, ni raconté. Rien n'est effacé
- **Dire quand le noter** en fait une demande du créateur, qui prend sa place dans la liste. Elle s'ouvre déjà remplie : c'est l'écran ci-dessous. L'original revient quand on la retire
- Ce dont l'app se sert dans ses calculs (les positions, « est flou », « a dit »...) se renomme et se désactive, mais ne prend pas de règle

### Ses demandes
Ce qu'il fait chercher en plus, avec ses mots. Une demande sert à tous ses événements, et se lance ou non à chaque analyse. **Ajouter** au bout d'un groupe la range dedans.

- **Deux façons de créer**, avec une bascule. **Avec l'IA** : le créateur écrit ce qu'il veut, elle répond avec une fiche, et il précise en lui répondant. Le choix du modèle est sous le champ. **Moi-même** : seulement les champs de la fiche. Ce qui est rempli reste en passant de l'un à l'autre
- **Tester**, au bout de la ligne du titre, dès qu'une demande existe : on coche les demandes, on ajoute des photos ou un texte, et ce que l'IA trouve s'affiche sous chacun, demande par demande. Rien n'est gardé
- **La règle** : quand le noter, quand ne pas le noter, et ce qu'il faut préciser (« dis lequel », « dis avec qui »). Elle part telle quelle vers le modèle, noms masqués
- Où chercher (photos ou textes), au sujet d'une personne ou du tout. Ces choix sont figés dès que la demande a servi
- **Son nom**, en premier : quelques mots lus après un prénom dans la relecture et les histoires. L'exemple dessous montre la phrase pendant qu'on écrit. S'il est déjà pris, l'app dit par quoi
- À confirmer dans la relecture, sauf choix contraire

## 13. Tes scènes
Des moments animés à soi, écrits par une IA. On y va depuis les réglages, ou depuis les scènes d'un visuel.

- **Demander** : dire ce qu'on veut voir, avec trois idées pour commencer, et choisir le modèle. La scène s'ouvre dès qu'elle est prête
- **La regarder** : elle joue avec ses photos, un passage de ses histoires et les couleurs de sa signature. Un bouton en montre d'autres. Si l'essai a laissé un doute, l'écran le dit
- **La retoucher** : « plus lent », « plus grand », ou ses mots. Chaque retouche est une version de plus, et on peut revenir à une ancienne
- **Garder pour mes récaps** : une seule version à la fois. Tant qu'elle ne l'est pas, aucun récap ne la propose
- **Supprimer** : avec toutes ses versions. Les récaps qui la montrent la gardent

## Choisir un modèle
Partout où une IA doit travailler, on choisit un modèle, rangé sous son fournisseur. **Le dernier utilisé pour ce travail** est proposé d'avance. À défaut, un modèle spécialisé de l'app, puis le dernier utilisé pour un travail voisin, puis un modèle qui reste sur l'ordinateur. Une IA qui n'a jamais reçu de photos n'est pas proposée pour en recevoir : la première fois, c'est toujours un choix. La règle est dans `sessions.par_defaut`.

## États à prévoir partout
Vide, en cours, terminé, en erreur avec quoi faire, et « à revoir ».

## Couper l'app
En haut de chaque écran. L'app tourne en arrière-plan, même l'onglet fermé : un message dit ce qui s'arrête, et demande confirmation.
