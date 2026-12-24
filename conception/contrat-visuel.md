# Contrat : créer le visuel

Passer d'une histoire à une page animée, puis à une vidéo. Trois étapes séparées, chacune refaisable seule.

| Étape | Qui | Création produite |
|---|---|---|
| 1. **Mettre en scène** | un modèle de langage | `mise_en_scene` : quoi montrer, comment, combien de temps |
| 2. **Dessiner les décors** (facultatif) | un générateur d'images | `decor`, un par scène concernée |
| 3. **Assembler** | l'app, sans IA | `page` (HTML), puis `video` (MP4) |

**Les vraies photos sont les vedettes.** Les décors les accompagnent.

## 1. Mettre en scène : `mettre_en_scene/1`

### Ce que l'app envoie
```json
{
  "contrat": "mettre_en_scene/1",
  "creation": 71,
  "scenes": [
    {"id": "s2", "role": "preuve", "texte": "9 photos à côté de {p4}, 9 sourires. On ne pose pas de question.", "images": ["e12", "e15", "e18"]}
  ],
  "images": [
    {"id": "e12", "format": "paysage", "personnes": 2, "liens": ["{p1} sourit", "{p1} est à côté de {p4}"]},
    {"id": "e15", "format": "portrait", "personnes": 3, "liens": ["{p1} sourit"]},
    {"id": "e18", "format": "video", "personnes": 2, "duree_ms": 4000, "liens": ["{p1} rit"]}
  ],
  "modeles": [
    {"id": "mosaique", "images": [3, 9], "champs": ["texte"]},
    {"id": "chiffre", "images": [0, 1], "champs": ["nombre", "texte"]}
  ],
  "decors_permis": true,
  "marque": {
    "univers": "Un vieil album de famille qu'on feuillette ensemble.",
    "reglages": {"mouvement": "discret", "rythme": "lent", "espace": "aere"},
    "interdits": ["néons"],
    "entrees_permises": ["poser", "glisser", "fondu"]
  },
  "indications": "plus rythmé"
}
```
Les photos ne sont pas envoyées, sauf si le créateur l'autorise pour cette session.

La marque vient de `marque.md`. `entrees_permises` dépend de son réglage `mouvement`. Les couleurs ne sont pas envoyées : la mise en scène n'en dépend pas.

### Ce que le modèle rend
```json
{
  "contrat": "mettre_en_scene/1",
  "creation": 71,
  "scenes": [
    {
      "id": "s2",
      "modele": "mosaique",
      "champs": {"texte": "9 photos à côté de {p4}, 9 sourires. On ne pose pas de question."},
      "images": ["e12", "e15", "e18"],
      "duree_ms": 6000,
      "entree": "glisser",
      "decor": null
    }
  ]
}
```

### Les modèles de scène au départ

| Modèle | Montre | Images |
|---|---|---|
| `titre` | un grand texte | 0 ou 1 |
| `photo` | une photo en grand, un texte court | 1 |
| `mosaique` | une série qui se remplit | 3 à 9 |
| `chiffre` | un nombre qui défile, puis sa phrase | 0 ou 1 |
| `comparaison` | deux côtés face à face | 2 |
| `duo` | deux personnes réunies | 1 ou 2 |
| `citation` | une phrase dite, mise en valeur | 0 ou 1 |
| `extrait_video` | le vrai passage d'une vidéo | 1 |
| `diplome` | le titre officiel de la personne | 0 ou 1 |
| `final` | le compliment et une dernière photo | 1 |

Ajouter un modèle de scène ne change ni la base ni le contrat : il apparaît dans `modeles`.

### Ce que l'app vérifie
- toutes les scènes sont là, dans le même ordre
- le modèle et les images existent, l'entrée est permise, et le nombre d'images convient
- **le texte n'a pas changé** : il peut être réparti entre les champs, pas réécrit. `nombre` doit figurer dans le texte de la scène
- la durée laisse le temps de lire : 1,5 seconde plus 0,3 seconde par mot, entre 3 et 10 secondes. Trop court : l'app allonge

## 2. Dessiner les décors : `decor/1`
```json
{
  "contrat": "decor/1",
  "creation": 74,
  "description": "un trousseau de clés posé dans un frigo ouvert, dessin au crayon",
  "couleurs": ["#F6EFE2", "#B93A0B"],
  "format": "9:16"
}
```
Le modèle rend une image. L'app vérifie son type, sa taille et son format.

- **Aucune personne réelle** : pas d'image réaliste d'un membre, ni de scène montrant un membre dans une situation qui n'a pas eu lieu. Objets, lieux et motifs seulement.
- Aucune photo et aucun prénom ne sont envoyés.
- Pas de texte dans l'image : l'app l'écrit elle-même, sans faute et modifiable.
- Un décor raté n'empêche rien : l'app prend un fond de la marque.

## 3. Assembler, sans IA
**La page**
- applique la marque : couleurs par rôles, formes, polices, mouvement
- remplace les variables par les prénoms et corrige l'élision
- recadre les photos à partir des cadres des visages, pour ne couper personne
- avance seule, avec pause, retour et passage à la scène suivante
- s'adapte au téléphone et à l'ordinateur, et respecte le réglage « réduire les animations »
- lance la musique seulement après un geste, car les navigateurs bloquent le son automatique
- contient tout dans un dossier : aucune ressource chargée depuis Internet

**La vidéo** : la même page, jouée par un navigateur invisible et enregistrée en MP4 vertical, 1080 × 1920.

Les photos copiées dans le résultat sont réduites et sans métadonnées. Seules celles qui sont montrées y figurent.

**Musique** : un morceau du créateur, ou un morceau libre de droits fourni avec l'app.

## 4. Refaire

| On change | On refait |
|---|---|
| une phrase de l'histoire | la mise en scène de cette scène, puis l'assemblage |
| les couleurs, les formes, les polices | l'assemblage ; les décors dessinés si on veut les accorder |
| le mouvement, le rythme, l'univers | la mise en scène, puis l'assemblage |
| un décor | ce décor, puis l'assemblage |
| un prénom | l'assemblage seulement |
| la musique | l'assemblage seulement |

Une mise en scène partielle utilise `version_precedente` et `a_refaire`, comme pour raconter.

## 5. À vérifier avec de vraies données
- les modèles de scène sont-ils assez variés pour regarder dix récaps de suite sans se lasser ?
- la durée de lecture convient-elle ?
- l'export vidéo est-il fluide sur une machine modeste ?
