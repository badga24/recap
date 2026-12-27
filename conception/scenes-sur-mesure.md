# Scènes sur mesure

Une scène écrite par l'IA du créateur, en HTML, CSS et JavaScript, au lieu d'un modèle fourni par l'app. **À l'essai** : le lecteur sait les jouer, mais l'app n'en demande pas encore. Pour essayer :

```bash
.venv/bin/python scripts/essayer_scenes.py SORTIE --video        # les exemples de lecteur/scenes/
.venv/bin/python scripts/essayer_scenes.py SORTIE ma-scene.html --photos DOSSIER
```

## Les exemples
Ils sont dans `lecteur/scenes/`, livrés avec l'app : une IA apprend plus d'une scène qui marche que d'une longue consigne. Chacun montre une technique qu'aucun autre ne montre.

| | Technique | Photos |
|---|---|---|
| Photo | aucun script, seulement du HTML et du CSS | 1 |
| Affiche | le texte seul, mesuré et mis en page | 0 |
| Crayon | des traits SVG qui se dessinent et tremblent | 1 |
| Manège | de la 3D en CSS | 3 à 6 |
| Mosaïque | tout change d'un coup, sur le tempo | 3 à 9 |
| Polaroids | une physique simple : vitesse, rebond, amorti | 3 à 9 |
| Lampe de poche | une toile par-dessus la photo, guidée par les visages | 1 |
| Éclats | des centaines de morceaux de photo, un ressort pour chacun | 1 |

Photo, Affiche et Mosaïque refont à ce format les modèles `photo`, `titre` et `mosaique` de l'app.

Un exemple commence par sa fiche, que lit `exemples.py` : son nom, une phrase, « Technique : », « Photos : ». Il doit tenir avec un texte court ou long, et avec le minimum comme le maximum de photos.

## Ce qu'écrit l'IA
Un seul fichier : du HTML, une balise `<style>`, une balise `<script>`.

```html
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

L'app se charge de ce qui est délicat :

| Dans le HTML | |
|---|---|
| `data-photo="1"` | la photo 1 remplit cette zone, sans couper personne |
| `data-texte` | le texte, phrase par phrase, à la plus grande taille qui tient. La zone doit avoir une hauteur |

| Dans le script : `recap.` | |
|---|---|
| `largeur`, `hauteur`, `u` | l'écran, et un centième de sa largeur : toutes les tailles en découlent |
| `duree`, `battement` | en millisecondes ; `battement` vaut 0 sans tempo connu |
| `texte`, `phrases`, `champs`, `couleurs`, `mouvement` | le texte et sa découpe dans le temps, les couleurs de la signature, son énergie de 1 à 3 |
| `photos` | pour chacune : `image`, `l`, `h`, et `visages` en parts de l'image (`[x, y, largeur, hauteur]`) |
| `photo(n)`, `ecrire(zone)`, `cadrer(n, l, h)`, `toile()` | créer une photo, écrire dans une zone, savoir où placer une photo, obtenir une toile |

En CSS : `--u`, `--b` et `--t` (fond et texte de la scène), `--a` et `--sur-a` (accent), et les rôles de la signature.

## Le temps
Le bac à sable (`lecteur/bac-a-sable.js`) remplace `requestAnimationFrame`, `setTimeout`, `setInterval`, `Date`, `performance.now` et `Math.random`, et place les animations CSS lui-même. Une scène avance par pas d'un soixantième de seconde, quel que soit l'ordinateur. Deux navigateurs qui filment chacun leur passage sont donc d'accord.

- Une scène ne sait qu'avancer. Pour revenir en arrière, elle recommence et rattrape
- `animationend` et les vidéos ne sont pas gérés. Un extrait vidéo montre son image fixe

## L'isolement
La page contient de vraies photos, et elle se partage. La scène tourne dans un cadre `sandbox="allow-scripts"` :

- elle ne voit ni la page ni l'app, seulement ses photos et son texte
- les règles de la page n'autorisent que les scripts lus par l'app, reconnus à leur empreinte, et aucun chargement extérieur
- WebRTC échappe à ces règles : il est retiré avant la scène, **dans le même script**. À part, la scène pourrait se recopier dans un autre cadre et le retrouver

`tests/test_scenes.py` tente de sortir par chacun de ces chemins, avec le navigateur de l'ordinateur. Restent la recherche de noms de domaine, qui n'est pas testée, et Safari.

## Quand ça rate
Une scène illisible, ou qui échoue au démarrage, laisse sa place à un modèle de l'app (`repli`). C'est aussi le cas si la signature ou le téléphone demande de ne rien animer.

**Une scène qui ne rend pas la main** est arrêtée, puis remplacée de la même façon, au démarrage comme en cours de route :
- **Une garde dans chaque boucle** (`boucles.py`, `__tour` dans le bac à sable) : au-delà de 2 secondes pour un seul instant, 4 au démarrage, elle lève une erreur. C'est la seule protection dans Firefox, où une scène qui boucle gèle toute la page. Chrome la fait tourner à part. Safari n'a pas été mesuré
- **Le silence** : pendant la lecture, une scène visible qui ne répond plus depuis 4 secondes est remplacée. C'est ce qui arrête une expression régulière sans fin, que les gardes ne voient pas. Dans Firefox, ce cas-là gèle encore la page
- **Avant une vidéo**, chaque scène est jouée jusqu'au bout. Elle a son propre temps et son propre hasard : ce qui passe à l'essai passe en filmant

## Ce qui reste, si l'essai convainc
1. Une demande `scene/1`, et le contrôle de ce que l'IA rend : texte entièrement lisible, avec peu ou beaucoup de texte et de photos
2. Un catalogue du créateur, et une copie de la scène dans chaque visuel
3. Un écran pour décrire, voir et retoucher
