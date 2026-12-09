# Base de référence — mosaïques de dossiers Mon Univers / FIFOU

**Statut : base de travail validée par l'utilisateur.**  
**Source de référence : dépôt GitHub `cftcmafsas-ai/Mon-Univers`, branche `main`.**  
**Cette base remplace les essais et réglages provisoires précédents.**

## Principe

Les mosaïques de dossiers de Mon Univers et de FIFOU doivent reposer sur une seule base visuelle et géométrique partagée. FIFOU ne doit pas créer une variante indépendante : toute évolution de cette base doit rester cohérente dans les deux environnements.

Cette référence fixe les paramètres de la mosaïque 3D et l'espacement validé. Elle ne donne pas l'autorisation de modifier les autres éléments de l'interface.

## Géométrie validée

- Trois colonnes sur grand écran.
- Inclinaison : colonne 1 = **20°**, colonne 2 = **20°**, colonne 3 = **30°**.
- Profondeur : `translateZ(-42px)`.
- Compensation de largeur projetée : colonnes 1 et 2 = `scaleX(1.0642)` ; colonne 3 = `scaleX(1.1547)`.
- Angles, facteurs et profondeur figés : ne pas les modifier lors d'un réglage d'espacement.

## Espacement validé

### Grand écran

- Entre colonne 1 et colonne 2 : **64 px**, inchangé.
- Entre colonne 2 et colonne 3 : **192 px**, soit trois fois l'espacement de base de 64 px.
- Mise en œuvre : conserver l'écart de grille de 64 px et ajouter 128 px de marge uniquement aux tuiles de la troisième colonne.

### Tablette (breakpoint jusqu'à 900 px)

- Écart de base entre colonnes : **35 px**.
- Entre colonne 1 et colonne 2 : **35 px**.
- Entre colonne 2 et colonne 3 : **105 px**, soit trois fois 35 px.
- Mise en œuvre : conserver l'écart de grille de 35 px et ajouter 70 px uniquement aux tuiles de la troisième colonne.

### Mobile (breakpoint jusqu'à 600 px)

- Deux colonnes.
- Écart mobile : **10 px**.
- Transformations 3D désactivées sur les tuiles mobiles.
- Pas de décalage spécifique de troisième colonne dans la présentation mobile.

## Périmètre des modifications

Un réglage d'espacement ne modifie que l'espace demandé. Il ne change pas les angles 20° / 20° / 30°, la profondeur 3D, les facteurs `scaleX`, les dimensions ou le contenu des dossiers, les couleurs, la transparence, les effets, les interactions, la navigation, ni les autres colonnes ou mosaïques non visées.

## Règle de maintenance

- Cette fiche est la référence commune pour Mon Univers et FIFOU.
- Avant toute modification ultérieure, lire cette fiche et inspecter les règles réellement actives dans le dépôt.
- Les anciens essais de réglage sont supersédés : ne pas les réintroduire dans le code actif.
- L'historique Git est conservé comme traçabilité ; les commits d'essai antérieurs ne constituent plus la référence.
- Toute modification reste sur GitHub tant qu'une demande distincte de publication n'a pas été formulée. Aucun déploiement n'est déclenché par cette fiche.

## Fichiers de référence

- `index.html` : règles géométriques actives de la mosaïque du centre de pilotage Mon Univers.
- `shared/folder-mosaic.css` et `shared/folder-mosaic.js` : styles et comportement communs des dossiers personnalisables.
- `assistant.html` et l'interface FIFOU : à maintenir en parité avec cette base lorsqu'elles affichent la même mosaïque.
