# Scènes sur mesure

Une scène écrite par l'IA du créateur, en HTML, CSS et JavaScript, au lieu d'un modèle fourni par l'app. Il la décrit avec ses mots, la regarde avec ses photos, la fait retoucher, et la garde pour ses récaps.

Pour en essayer une sans l'app :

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
Un seul fichier : du HTML, une balise `<style>`, une balise `<script>`. Le mode d'emploi est dans `lecteur/scenes/mode-d-emploi.md`, livré avec l'app.

Une IA reliée le reçoit avec chaque exemple qu'elle lit (`voir_exemples`, `lire_exemple`). Pour une IA que l'app appelle elle-même, `exemples.consignes` donne le même texte.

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

## Essayer
Une IA reliée essaie sa scène avec `essayer_scene` (`essai.py`). L'app la joue deux fois dans un navigateur sans fenêtre : trois mots et le minimum de photos, puis un long texte et le maximum. Les photos sont des personnes dessinées, jamais celles du créateur.

Elle rend :
- **les erreurs**, avec leur ligne dans le fichier de l'IA
- **ce qui ne va pas** : un mot jamais écrit, caché, coupé, trop pâle ou trop petit ; une photo jamais vue ; rien qui bouge ; une scène trop lourde
- **deux planches** de quatre images

Un mot est lisible si effacer son encre change l'image, avec assez de contraste (`lecteur/examen.js`, ajouté au bac à sable seulement ici). Il suffit qu'il le soit à un moment. Ce qu'une scène écrit elle-même sur une toile ne se vérifie pas ainsi : la remarque le dit, et l'IA regarde les images.

Sans navigateur sur l'ordinateur, l'outil le dit, et l'IA peut quand même donner sa scène.

## La demander : `scene/1`
`ecriture.py`. Une session `ecrire_scene` par demande, pour une nouvelle scène ou une retouche.

```json
{
  "contrat": "scene/1",
  "session": 12,
  "voulue": "Mes photos tournent sur une boule à facettes",
  "scene_a_retoucher": "<!-- ... -->",
  "retouche": "plus lent",
  "remarques": ["Avec un texte long et 6 photo(s) : Trop pâle..."]
}
```
Les trois derniers champs ne sont là que pour une retouche. Les noms sont masqués ; aucune photo ni aucun texte des récaps ne part. Le modèle rend `{"contrat", "session", "scene"}` : le fichier entier.

**L'app joue la scène avant de l'accepter** :
- une erreur la refuse. Le modèle reçoit sa propre réponse et les raisons, trois essais en tout
- une remarque peut se tromper : la scène est corrigée une fois, puis acceptée. L'écran dit alors qu'il reste un doute, et la prochaine retouche reçoit les remarques
- si la correction échoue, on garde la scène d'avant, qui se jouait

Une IA reliée a déjà essayé la sienne et vu les images : une remarque ne la fait pas refuser.

## La garder
Table `scene`, une ligne par version (`scenes.py`). Une seule version de chaque scène est gardée, et c'est elle que les récaps proposent.

- **La mise en scène par une IA** la reçoit parmi les modèles, avec ce qu'elle montre (`montre`), jamais son code. La consigne est de s'en servir une fois au plus par récap
- **À la main**, elle est dans les présentations de chaque scène du visuel
- **La mise en scène faite par l'app** ne la choisit pas : sans lire le texte, elle mettrait un générique de film n'importe où
- **Chaque visuel copie celles qu'il montre** (`sur_mesure`). Leur nom vient de leur code (`scene-` et son empreinte) : retoucher ou supprimer une scène ne change rien aux récaps déjà faits

L'aperçu prend un vrai passage d'une histoire choisie, avec ses photos et les couleurs de la signature. Sans histoire qui convienne, il prend les dernières photos, et des personnes dessinées s'il en manque.
