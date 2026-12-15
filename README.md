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
- Sur téléphone, les deux produits mobiles s'affichent en plein écran ; le Cockpit se lit mieux sur ordinateur ou tablette

## Modifier

Les sources sont dans `src/`. Après une modification :

```bash
node build.cjs             # réassemble index.html
node tools/shots.cjs all   # captures d'écran de contrôle dans .work/shots (Playwright requis)
```

- `src/css/base.css` : couleurs, typographie et composants communs. Les couleurs se changent dans les blocs `[data-skin]` en tête de fichier.
- `src/screens/*.html`, `src/css/*.css`, `src/js/*.js` : un trio de fichiers par produit.
- `src/js/core.js` : navigation et utilitaires partagés.
- `src/icons.svg` : icônes, logo et voitures. `src/fonts/`, `src/img/` : polices et photos, embarquées dans `index.html` à l'assemblage.
