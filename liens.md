# Catalogue des types de lien

Un lien relie une personne à une source (photo, image de vidéo, passage de texte) et dit une chose qu'on y voit ou qu'on y lit.

```
Karim ──[sourit]───────────────► photo 12
Karim ──[est à côté de : Léa]──► photo 12
Karim ──[a pour rôle : trésorier]──► rapport.pdf
```

## Les trois étapes
1. **Relever** : créer les liens, sans interpréter
2. **Compter** : interroger les liens existants
3. **Raconter** : interpréter, avec le guide. C'est la seule étape où on interprète

## Règles
- **Un lien dit ce qui est là, jamais ce qui manque.** Pas de « sourit : non », mais « a le visage neutre ».
- **Un lien se comprend seul.** Si on doit deviner ce qu'il veut dire, il faut un type plus précis.
- **Pas de lien, pas de conclusion.** L'absence de « sourit » ne veut rien dire.
- **Ce qui se voit, pas ce qui se ressent** : « sourit », pas « est joyeux ».
- **Le créateur a le dernier mot** : un lien qu'il retire ne revient pas, même si un modèle le retrouve.

## Lire les tableaux
- **Série** : types qui s'excluent. Une personne a un seul lien par série sur une même source. Sans série, les liens se cumulent.
- **Précision** : ce qui complète le lien, soit une autre personne, soit un texte court.
- **Fiabilité** : A plutôt fiable, B à relire, C à confirmer par le créateur. Estimations à vérifier sur de vraies photos.

## 1. Personne et image

| Type de lien | Série | Précision | Fiabilité |
|---|---|---|---|
| sourit | expression | | A |
| rit | expression | | B |
| a le visage neutre | expression | | B |
| fait une grimace | expression | | B |
| a le visage caché | expression | | B |
| a les yeux ouverts | yeux | | B |
| a les yeux fermés | yeux | | B |
| regarde l'objectif | regard | | B |
| regarde quelqu'un | regard | personne | C |
| regarde ailleurs | regard | | B |
| est debout | posture | | A |
| est assis | posture | | A |
| est accroupi | posture | | B |
| est allongé | posture | | B |
| lève le pouce | | | B |
| croise les bras | | | B |
| lève les bras | | | B |
| montre du doigt | | | C |
| montre ses biceps | | | C |
| mange | | texte | C |
| boit | | texte | C |
| cuisine | | | C |
| parle | | | C |
| danse | | | C |
| joue | | texte | C |
| porte du matériel | | texte | C |
| prend des notes | | | C |
| utilise son téléphone | | | B |
| tient | | texte | B |
| porte (vêtement, accessoire) | | texte | B |
| est au centre | place | | A |
| est sur le côté | place | | A |
| est à l'arrière-plan | place | | B |
| est flou | | | A |
| est coupé par le cadre | | | A |
| pose pour la photo | pose | | B |
| est pris sur le vif | pose | | B |
| est seul sur l'image | | | A |

## 2. Personne et autre personne, sur une image
Un lien par personne : à côté de Léa et de Paul, cela fait deux liens.

| Type de lien | Précision | Fiabilité |
|---|---|---|
| est à côté de | personne | B |
| parle avec | personne | C |
| rit avec | personne | C |
| tient par l'épaule | personne | C |
| trinque avec | personne | C |

## 3. Personne et texte

| Type de lien | Précision | Fiabilité |
|---|---|---|
| est cité | | A |
| a pour rôle | texte | B |
| a fait | texte | B |
| a proposé | texte | B |
| a défendu | texte | B |
| a dit | texte, mot pour mot | B |
| a eu un imprévu | texte | B |

## 4. Source seule, sans personne

| Type de lien | Série | Précision | Fiabilité |
|---|---|---|---|
| se passe en intérieur | cadre | | A |
| se passe en extérieur | cadre | | A |
| se passe à | | texte | B |
| montre (objet, nourriture) | | texte | B |
| contient le texte | | texte | B |
| montre quelque chose d'inattendu | | texte | C |
| rapporte une décision | | texte | B |
| rapporte un imprévu | | texte | B |

Le nombre de personnes et l'heure n'ont pas besoin de lien : la base les connaît déjà.

## 5. Compter
Les règles de calcul sont dans `conception/calculs.md`. L'essentiel pour choisir un type de lien : le total vient des liens de la même série. Karim a 18 liens « sourit » et 2 liens « a le visage neutre » : il sourit 18 fois sur 20. « A le visage caché » ne compte pas dans le total.

## 6. Ce qu'on ne relève pas
- **L'apparence physique** : corpulence, beauté, âge apparent
- **L'intime** : santé, origine, religion, orientation, opinions politiques
- **Les états supposés** : ivre, triste, fâché, amoureux

## 7. Ajouter un type de lien
C'est ainsi que l'app s'améliore. Ajouter une ligne en vérifiant :
1. Est-ce que ça se voit ou se lit directement ?
2. Est-ce que le nom se comprend seul, sans négation ?
3. Est-ce que ça exclut un autre type ? Si oui, le mettre dans la même série
4. La personne accepterait-elle de le lire devant son groupe ?

Seul le nouveau type est ensuite cherché dans les sources déjà traitées.

Ce catalogue vaut pour tout le monde. Pour son propre groupe, le créateur change cette liste dans l'app, dans **Réglages**, **Ce que l'app repère** : ses choix restent dans sa base, et une mise à jour ne les efface pas.
