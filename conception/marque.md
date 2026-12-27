# La marque visuelle

L'identité graphique d'un récap. Le créateur choisit une à trois couleurs et décrit l'ambiance avec ses mots ; l'app calcule la palette, un modèle déduit le reste.

```
Couleurs choisies ──► calcul (Material 3, sans IA) ──► palette complète ──┐
                                                                          ├──► MARQUE
Texte libre ────────► modèle (deduire_marque/1) ─────► réglages ──────────┘
                          le créateur retouche, l'IA garde ses choix
```

Une marque sert à plusieurs récaps. L'une est la marque par défaut, que l'app appelle **ta signature** : la première que le créateur enregistre, ou celle qu'il désigne ensuite. Chaque récap peut en utiliser une autre. Le **ton** (`guides/`) reste séparé.

## 1. Les couleurs, sans IA
Bibliothèque : `@material/material-color-utilities`, celle de Material 3 (licence Apache 2.0). Elle tourne dans l'interface, une fois regroupée par un outil comme esbuild.

| Le créateur donne | L'app en fait |
|---|---|
| **1 couleur** (obligatoire) | la palette principale, et toutes les autres |
| **une 2e, une 3e** (facultatives) | elles remplacent les palettes secondaire et tertiaire |
| **rien** | l'app propose des couleurs tirées des photos, sur l'ordinateur, ou le modèle en suggère d'après le texte |

De là viennent les **rôles** : fond, texte, accent, accent doux, et la couleur de texte qui va sur chacun, en clair et en sombre. Les modèles de scène n'utilisent que des rôles, jamais un code couleur : changer de marque recolore tout.

**Les variantes** changent l'ambiance avec la même couleur de départ :

| Variante | Effet | Dans la bibliothèque |
|---|---|---|
| `pose` | douce, équilibrée | TonalSpot |
| `vif` | très colorée | Vibrant |
| `expressif` | contrastes inattendus | Expressive |
| `fidele` | reste au plus près de la couleur choisie | Fidelity |
| `neutre` | presque grise | Neutral |
| `mono` | noir, blanc, gris | Monochrome |

**À savoir** : la couleur choisie est ajustée pour rester lisible. En `fidele`, elle se retrouve telle quelle ou presque dans l'accent, mais pas partout. L'écran le montre tout de suite.

Le créateur peut **imposer** le fond, par exemple crème : l'app en déduit s'il est clair ou sombre. Un modèle livré peut imposer d'autres rôles. L'app vérifie alors le contraste (4,5 au moins) et propose la nuance lisible la plus proche s'il est insuffisant.

## 2. Les réglages déduits du texte

| Réglage | Valeurs | Agit sur |
|---|---|---|
| `variante` | les six ci-dessus | la palette |
| `mode` | clair, sombre | la palette |
| `formes` | anguleux, doux, arrondi, pilule | coins des photos, blocs, boutons |
| `mouvement` | aucun, discret, present, spectaculaire | nombre d'éléments animés et types d'entrée permis |
| `rythme` | lent, normal, rapide | durée des entrées et des scènes |
| `courbe` | nette, souple, rebond | façon d'arriver et de s'arrêter |
| `titres` | empattements, simple, arrondie, manuscrite, machine | police des titres |
| `texte` | empattements, simple, arrondie | police du texte, toujours lisible |
| `photos` | plein_cadre, bordees, tirage, decoupees | présentation des photos |
| `espace` | aere, normal, dense | marges et nombre d'éléments |
| `matiere` | aucune, papier, grain | texture du fond |
| `decors` | aucun, dessins, formes | ce qu'on dessine autour |

Trois champs restent en texte, pour le modèle qui met en scène et le générateur de décors : `univers`, `consigne_decors`, `interdits`.

**Les motifs** (`motifs/1`, voir `contrat-visuel.md`) remplacent les formes de l'app au fond des récaps. Le créateur les décrit une fois, un modèle les dessine. `decors` garde son rôle : `aucun` les cache, `dessins` les montre petits, `formes` les montre en grand.

Les listes sont fermées : l'app sait donc afficher toute combinaison. Ajouter une valeur, c'est ajouter son rendu dans le code.

## 3. Le contrat : `deduire_marque/1`

### Ce que l'app envoie
```json
{
  "contrat": "deduire_marque/1",
  "texte": "Un truc chaleureux, un peu rétro, comme les vieux albums. Des formes rondes. Que ça bouge, mais sans donner le tournis.",
  "couleurs": ["#B93A0B"],
  "verrouilles": {"mode": "clair"},
  "reglages_possibles": {
    "formes": ["anguleux", "doux", "arrondi", "pilule"],
    "mouvement": ["aucun", "discret", "present", "spectaculaire"]
  }
}
```

### Ce que le modèle rend
```json
{
  "contrat": "deduire_marque/1",
  "reglages": {
    "formes": {"valeur": "arrondi", "origine": "dit", "d_apres": "Des formes rondes"},
    "mouvement": {"valeur": "present", "origine": "dit", "d_apres": "Que ça bouge, mais sans donner le tournis"},
    "matiere": {"valeur": "papier", "origine": "deduit", "d_apres": "comme les vieux albums"},
    "espace": {"valeur": "normal", "origine": "defaut"}
  },
  "univers": "Un vieil album de famille qu'on feuillette ensemble.",
  "consigne_decors": "Petits dessins au crayon d'objets du quotidien.",
  "interdits": ["effets de vitesse", "néons"],
  "couleurs_suggerees": [],
  "questions": []
}
```

- `origine` : **dit** (écrit dans le texte), **deduit** (interprété), **defaut** (rien dans le texte). L'écran montre les trois différemment : le créateur vérifie surtout ce qui est déduit.
- `couleurs_suggerees` : seulement si le créateur n'en a choisi aucune.
- `questions` : 3 au plus, si le texte est trop vague ou se contredit. Elles viennent de `marques/questions.md`. On peut les ignorer.

### Ce que l'app vérifie
- chaque valeur est dans la liste ; sinon elle prend la valeur par défaut et le signale
- `d_apres` figure mot pour mot dans le texte ; sinon `dit` devient `deduit`
- un réglage de `verrouilles`, choisi par le créateur, n'est jamais changé
- une couleur suggérée est un code valide, et passe par le calcul de la partie 1

Sans aucun modèle, tout fonctionne : le créateur choisit les réglages lui-même.

## 4. Ajuster
Tout se voit en direct sur quatre exemples, un par style : les titres, les photos, les formes, le mouvement.

| Geste | Effet |
|---|---|
| Partir d'un modèle | tout le style est remplacé, sauf le nom |
| Changer un réglage | l'app note qu'il l'a choisi lui-même (`verrouilles`), sans rien lui demander : l'IA n'y touche plus |
| Choisir un fond clair, sombre, ou une couleur à soi | un seul des trois à la fois |
| « Demander à l'IA » | elle change le reste, puis l'écran dit ce qui a changé et ce qu'elle a gardé. On peut annuler, ou lui laisser revoir aussi ses choix |
| Dupliquer | une variante, sans toucher à l'original |

## 5. Dans la base
Une marque est un `guide` de type `marque` : `contenu` garde le texte libre, `reglages` garde les couleurs choisies, les rôles imposés, les réglages, leur origine, ceux qu'il a choisis lui-même, `signature` pour celle qui sert par défaut, `motifs` et `motifs_voulus` pour ce que le modèle a dessiné et les mots qui l'ont demandé. La session copie le tout au moment de créer un visuel, donc modifier une marque ne change pas les récaps déjà faits.

La palette calculée est enregistrée avec la page produite, pour garder le même rendu si la bibliothèque évolue.

## 6. Ce que la marque ne peut pas changer
- texte lisible, avec un contraste d'au moins 4,5
- aucun visage recouvert
- aucun membre dessiné de façon réaliste
- le réglage « réduire les animations » de la personne qui regarde passe avant `mouvement`
