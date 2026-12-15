# Modena OS · maquette cliquable

Maquette de démonstration d'un système de pilotage pour Modena, centre d'esthétique automobile.
Trois produits, sept écrans chacun, reliés par un seul dossier client.

**C'est une proposition, pas un produit en service : toutes les données sont fictives** (client, véhicule, chiffres, équipe, garages).
Le logo, les polices et deux photos reprennent la charte du site public de Modena pour que la maquette se lise dans son univers.

| # | Produit | Pour qui | Ce qu'il montre |
|---|---------|----------|-----------------|
| 01 | Devis Express | client, sur mobile | le site passe en prêt-devis : plaque, photos, teinte réelle, estimation, créneau |
| 02 | Cockpit | direction, sur grand écran | flux atelier, goulots, ventes, planning, ouvertures de comptes, marge |
| 03 | Espace Client | client, sur mobile | suivi en direct, temps avant livraison, accord sur supplément, paiement, restitution |

## Ouvrir la maquette

Ouvrir `index.html` dans un navigateur. Le fichier est autonome : il fonctionne hors ligne, sans serveur.

- Un clic sur la voiture de l'accueil lance la démonstration
- Flèches gauche / droite : écran précédent / suivant
- Touches 1, 2, 3 : aller à un produit
- Échap : retour à l'accueil
- Le lecteur s'adapte à l'écran : cadres d'appareil et notes autour sur ordinateur ; écran à taille réelle et notes à côté sur tablette ou pliable déplié ; plein écran sur téléphone
- Le Cockpit se lit mieux en tenant la tablette ou le pliable en paysage
- Sur téléphone ou pliable : le bouton en haut à droite de l'accueil passe en plein écran, et le geste « retour » revient à l'écran précédent sans quitter la maquette

## Parti pris graphique

Matière verre, dans l'esprit des interfaces Apple récentes : panneaux translucides, liserés clairs, barres flottantes en capsule, contenu qui se fond aux bords en défilant.
Derrière le verre, la photo du tunnel de lumière de l'atelier, floutée ; elle dérive lentement et suit l'inclinaison de l'appareil.
La charte Modena reste entière : noir et blanc, Gulzar pour les titres, Outfit pour le texte. Les seules couleurs vives sont les états et la peinture des voitures.

## Modifier

Les sources sont dans `src/`. Après une modification :

```bash
node build.cjs             # réassemble index.html
node tools/shots.cjs all   # captures d'écran de contrôle dans .work/shots (Playwright requis)
```

- `src/css/base.css` : couleurs, matière verre, typographie et composants communs. Le mode d'emploi du verre et la liste des jetons sont en tête de fichier ; les couleurs se changent dans les blocs `[data-skin]`.
- `tools/ambiance.cjs` : refabrique les fonds d'ambiance (`src/img/amb-*.jpg`) à partir de la photo du tunnel de lumière.
- `src/screens/*.html`, `src/css/*.css`, `src/js/*.js` : un trio de fichiers par produit.
- `src/js/core.js` : navigation et utilitaires partagés.
- `src/icons.svg` : icônes, logo et voitures. `src/fonts/`, `src/img/` : polices et photos, embarquées dans `index.html` à l'assemblage.
