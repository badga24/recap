# Écrire une scène de Recap

Une scène est un petit film vertical de quelques secondes, à l'intérieur du récap d'une personne ou d'un groupe : une ou plusieurs phrases, et souvent des photos. Tu écris un seul fichier : une fiche en commentaire, du HTML, une balise `<style>`, une balise `<script>`.

```html
<!--
Nom de la scène
Une phrase qui dit ce qu'on voit.
Technique : ce qui la fait marcher
Photos : 1 à 4
-->
<div data-photo="1"></div>
<div data-texte data-taille="9"></div>
<style>
  .photo { position: absolute; inset: 0 0 25%; }
  [data-texte] { position: absolute; inset: 78% 7% 5%; }
</style>
<script>
  const x = recap.toile();
  requestAnimationFrame(function image(t) { /* t : millisecondes depuis le début de la scène */ requestAnimationFrame(image); });
</script>
```

« Photos » : le nombre qu'accepte la scène, de 0 à 9. Le script est facultatif. Ces balises n'ont pas d'attribut.

## Ce que l'app fait pour toi

| Dans le HTML | |
|---|---|
| `data-photo="1"` | la photo 1 remplit cette zone, sans couper personne. L'élément reçoit la classe `photo` : donne-lui une taille |
| `data-texte` | le texte de la scène, phrase par phrase, à la plus grande taille qui tient. La zone doit avoir une hauteur. `data-taille` : la taille maximale, en centièmes de la largeur |

| Dans le script : `recap.` | |
|---|---|
| `largeur`, `hauteur`, `u` | l'écran en pixels, et un centième de sa largeur : toutes les tailles en découlent |
| `duree`, `battement` | en millisecondes. `battement` : un temps de la musique, ou 0 si on ne le connaît pas |
| `texte`, `champs` | le texte entier. `champs.nombre` existe parfois |
| `phrases` | sa découpe dans le temps : `texte`, `debut`, `fin` |
| `couleurs` | `fond`, `texte`, `accent`, `sur_accent`, `accent_doux`, `sur_accent_doux`, `accent2`, `sur_accent2` |
| `mouvement` | l'énergie voulue, de 1 (discret) à 3 (spectaculaire) |
| `photos` | pour chacune : `image`, `l`, `h`, et `visages` en parts de l'image, `[x, y, largeur, hauteur]`. La liste des visages peut être vide |
| `photo(n)` | un nouvel élément avec la photo `n`, à partir de 1. À toi de le placer et de lui donner une taille |
| `ecrire(zone, { taille })` | écrit le texte dans cette zone, comme `data-texte` |
| `cadrer(n, l, h)` | où dessiner la photo `n` dans une zone de `l` sur `h` sans couper personne : `x`, `y`, `l`, `h` |
| `toile(zone)` | un contexte 2D qui couvre la zone, ou tout l'écran. On y dessine en pixels de la page |

En CSS : `--u` (un centième de la largeur), `--police-titre`, `--police-texte`, et les couleurs. Préfère `--b` et `--t` (fond et texte de cette scène), `--a` et `--sur-a` (ce qui ressort, et ce qu'on écrit dessus) : elles vont toujours ensemble. Le fond change d'une scène à l'autre, et l'app le peint déjà. Les rôles de la signature existent aussi : `--fond` avec `--texte`, `--accent` avec `--sur-accent`, `--accent-doux` avec `--sur-accent-doux`, `--accent2` avec `--sur-accent2`.

## Les règles
- **Le texte est lu en entier**, et rien d'autre n'est écrit : ni titre, ni mot ajouté. Il peut faire trois mots ou quatre phrases
- **Les visages se voient.** Rien ne les cache longtemps, rien ne les coupe
- **Les couleurs sont celles de la signature.** Le texte reste lisible quel que soit le fond
- **Ça bouge du début à la fin**, et l'essentiel est en place avant la fin : la scène suivante recouvre celle-ci
- **Toutes les tailles** en `--u` ou en pourcentages : l'écran change, du téléphone à la vidéo
- Aucun chargement extérieur : ni image, ni police, ni bibliothèque

## Le temps
Il est rejoué image par image pour la vidéo. `requestAnimationFrame`, `setTimeout`, `setInterval`, `Date`, `performance.now`, `Math.random`, les animations CSS et `element.animate` marchent, et donnent toujours le même résultat. `animationend` et les vidéos ne marchent pas, et personne ne clique.

Une boucle qui dure plus de deux secondes est arrêtée, et la scène remplacée.
