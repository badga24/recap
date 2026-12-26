# Les calculs

Passer des liens à des **constats** : des phrases chiffrées, vraies, prêtes à être racontées. L'app calcule, l'IA choisit ce qui mérite d'être dit.

Les seuils de ce document sont des points de départ, à régler sur de vraies données.

## 1. Compter en moments, pas en photos
Dix photos prises en une minute montrent une seule scène. On regroupe donc les fichiers en **moments**.

- Un nouveau moment commence s'il s'est passé plus de 2 minutes depuis la photo précédente, ou plus de 5 minutes depuis le début du moment.
- Une vidéo forme un moment par tranche de 5 minutes.
- Un fichier sans date est un moment à lui seul.

**Une personne a un lien pendant un moment :**
- **lien d'une série** (sourit, visage neutre) : c'est le plus fréquent de la série sur ce moment. En cas d'égalité, le moment est écarté du calcul ;
- **lien cumulable** (danse, à côté de) : il apparaît au moins une fois.

Les calculs se font en moments. Le constat donne aussi le nombre de photos, plus naturel dans une phrase.

## 2. Le total
Un total ne contient que les moments où on pouvait savoir.

| Type de lien | Moments comptés |
|---|---|
| D'une série | ceux où la personne a un lien de cette série, sauf « a le visage caché » |
| Cumulable | ceux où la personne est visible et où cette famille a été analysée |

**« Analysée »** veut dire qu'une tâche de cette famille est terminée sur l'image. Une image relevée à la main compte comme regardée pour toutes les familles : le créateur a noté ce qu'il y voyait. Pour un lien qu'il a ajouté lui-même, seulement si l'image a été relevée depuis : avant, personne ne pouvait l'y chercher.

Un moment où un lien incertain attend encore ta relecture est écarté pour ce lien.

Ne pas apparaître sur les photos ne veut pas dire être absent : on n'en tire aucun constat.

## 3. La formule
On compare toujours un lien **dans un contexte** et **en dehors**.

| | Avec le lien | Sans le lien |
|---|---|---|
| **Dans le contexte** | a | b |
| **Hors du contexte** | c | d |

- **Taux dans le contexte** : a / (a + b)
- **Taux en dehors** : c / (c + d)
- **Écart** : la différence entre les deux
- **Hasard** : test exact de Fisher, dans le sens de l'écart. C'est la probabilité d'obtenir un écart au moins aussi fort si le contexte ne jouait aucun rôle

**Exemple** : Karim est visible 20 fois et sourit 10 fois. À côté d'Anna, il sourit 6 fois sur 6 ; sans elle, 4 fois sur 14.
Taux : 100 % contre 29 %. Écart : 71 points. Hasard : 0,5 %.

Avec seulement 2 sourires sur 2 à côté d'Anna, et 8 sur 18 sans elle, le hasard monte à 24 % : on ne parle pas d'habitude.

## 4. Les types de constat

| Type | Lien dans un contexte | Conditions |
|---|---|---|
| **Association** | la personne avec quelqu'un, dans un lieu, pendant une activité / le reste du temps | au moins 3 moments avec les deux, 3 moments hors contexte, écart de 30 points, hasard sous 5 % |
| **Écart au groupe** | la personne / tous les autres | mêmes conditions, et le taux le plus haut ou le plus bas du groupe |
| **Évolution** | seconde moitié / première moitié de l'événement | mêmes conditions |
| **Duo** | Anna à côté de Karim / Anna à côté des autres | mêmes conditions |
| **Habitude** | pas de contexte : a / total | au moins 5 moments, taux de 60 % ou plus |
| **Exception** | pas de contexte : une seule fois | total d'au moins 8 moments |
| **Direct** | pas de calcul : un lien repris tel quel | surtout les textes : rôle, citation, imprévu |

Une exception se raconte comme une exception, jamais comme une habitude.

## 5. La force d'un constat

| Force | Hasard | Ce que l'IA peut dire |
|---|---|---|
| **solide** | 1 % ou moins | « toujours », « dès que », si le taux le permet |
| **probable** | 5 % ou moins | « souvent », « plus que les autres » |
| **indice** | au-dessus | le chiffre exact, sans généraliser |

Les habitudes, exceptions et liens directs n'ont pas de valeur de hasard : ils sont marqués `exact` et se racontent avec leur chiffre.

Quand l'écart est négatif (la personne sourit moins que les autres), les 3 moments demandés avec le lien se comptent du côté où il est le plus présent.

« Toujours » et « jamais » exigent un taux de 100 % ou de 0 %.

## 6. Ce que l'app propose
1. Elle teste toutes les combinaisons d'une personne.
2. Elle retire les évidences : deux liens de la même série, deux positions, et une liste tenue par le code (« pose » et « regarde l'objectif »). Ce qui est vrai de presque tout le monde (être debout, avoir les yeux ouverts) n'est ni une habitude ni une exception. Un duo remplace l'association qui dit la même chose.
3. Si « A avec B » et « B avec A » sortent tous les deux, elle garde le plus grand écart. De même dans une série : « sourit toujours » et « jamais le visage neutre » au même endroit ne font qu'un constat.
4. Dans chaque type, elle classe par `écart × force du hasard`, où la force est `-log10(hasard)`, plafonnée à 3. Les habitudes sont classées par taux, les exceptions par rareté du lien dans le groupe.
5. Elle garde **3 constats par type, 12 au plus** hors liens directs, pour varier la matière.

Parmi des centaines de combinaisons, certaines sortent par hasard. Le classement aide à choisir, il ne prouve rien.

## 7. Ce que l'IA peut demander
Outil `croiser` : un lien, dans un contexte, pour une personne.

```json
{"personne": "p1", "lien": "sourit", "contexte": {"lien": "est_a_cote_de", "autre": "p4"}}
```

Contextes possibles :

| Contexte | Écriture |
|---|---|
| un autre lien de la personne | `{"lien": "mange"}`, avec `autre` ou `texte` si besoin |
| le reste du groupe | `{"groupe": true}` |
| une période | `{"periode": "debut"}` ou `{"periode": "fin"}` |
| un événement parmi plusieurs | `{"evenement": "ev2"}` |

L'app répond par un constat, même décevant. Il reçoit un identifiant et peut être cité comme les autres :

```json
{
  "id": "c14",
  "type": "association",
  "personne": "p1",
  "lien": "sourit",
  "contexte": {"lien": "est_a_cote_de", "autre": "p4"},
  "dans": {"oui": 6, "total": 6},
  "hors": {"oui": 4, "total": 14},
  "photos": {"oui": 9, "total": 9},
  "hasard": 0.005,
  "force": "solide"
}
```

`photos` compte les photos dans le contexte. S'il n'y a rien à compter, l'app le dit et ne crée pas de constat. **20 demandes au plus par histoire.**

## 8. Limites à garder en tête
- **Pas de cause** : « tu souris plus à côté d'Anna », pas « grâce à Anna ».
- **Au même moment, pas forcément sur la même photo** : jusqu'à 5 minutes peuvent les séparer.
- **Des photos choisies** : on photographie les sourires plus que l'ennui. Un constat parle des photos, pas de toute la journée.
- **Des liens parfois faux** : une erreur du modèle fausse le compte. C'est une raison de plus de relire.
