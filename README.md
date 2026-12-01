# Paysage App

Outil de conception et de chiffrage pour paysagistes : on dessine un massif ou
une haie à l'échelle, l'application place chaque plante, compte les plants et
calcule le prix de vente avec les paramètres de l'entreprise.

## Ce que fait l'application

- **Massifs** : dessin à l'échelle (rectangle, ovale, haricot ou tracé libre),
  contexte, exposition, sol et style, proposition d'une palette de végétaux
  adaptés au froid du département, plan de plantation selon cinq modes de
  répartition (par groupes, mélange naturel, étagé, îlot, rubans), plantes
  déplaçables et supprimables à la main.
- **Haies** : longueur, espacement, un ou deux rangs en quinconce, quatre types
  de haie (persistante, champêtre, fleurie, mixte), motif répété le long du rang.
- **Chiffrage** : quantités tirées du plan, temps de travail poste par poste,
  déboursé sec, frais généraux, marge, prix de vente HT et TTC, recalculés en
  direct.
- **Documents** à la marque de l'entreprise (logo, couleur) : plan de plantation
  pour l'équipe, demande de prix fournisseur, récapitulatif chiffré, annexe
  illustrée pour le client (sans plan, ni quantités, ni prix). Impression ou PDF
  depuis le navigateur ; lignes de devis et liste fournisseur en CSV.
- **Calculette** : treize calculateurs (plantation, paillage, terrassement,
  densités, gazon, béton, pavés, bordures, terrasse bois, clôture, escalier,
  transport, TVA).
- **Végétaux** : la base de végétaux, avec vos prix d'achat.
- **Réglages** : identité de l'entreprise, taux horaire, frais généraux, marge,
  prix des fournitures, rendements, sauvegarde et restauration.

Les données (projets, réglages) sont enregistrées dans le navigateur de
l'appareil, sans serveur ni compte. La page Réglages permet de télécharger une
sauvegarde et de la restaurer ailleurs.

## Lancer le projet

```bash
npm install
npm run dev
```

Autres commandes : `npm test` (tests unitaires), `npm run build` (vérification
des types puis construction dans `dist/`, déployable sur tout hébergement
statique).

## Organisation du code

- `src/lib/` — le métier, sans interface : `geometrie`, `placement` (plan de
  plantation), `composition` (choix des végétaux), `chiffrage` (prix), `store`
  (enregistrement).
- `src/data/` — la base de végétaux et les départements.
- `src/pages/` — les écrans ; `src/pages/projet/` contient les étapes du
  parcours, `src/pages/calculette/` les calculateurs.
- `src/composants/` — le plan SVG et les briques des calculateurs.

Les prix, rendements et températures fournis au départ sont des valeurs
indicatives : chaque entreprise les remplace par les siennes dans les réglages.
