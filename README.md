# Satoriz Extension Firefox

Extension Firefox pour Android pour masquer les produits explicitement marqués comme indisponibles sur Satoriz et gérer le panier.

Le commanditaire indique disposer de l’autorisation nécessaire pour cette prestation. Le filtre fonctionne localement dans le navigateur, sans collecte ni transmission de données. L’extension ne valide ni ne paie de commande.

## Fonctionnement

- repère les cartes contenant un lien `/produits/` ;
- masque les cartes contenant une mention explicite telle que « Article non disponible », « Indisponible » ou « Rupture de stock » ;
- prend en charge les attributs de disponibilité explicitement définis à `false` ou à une valeur de rupture ;
- traite les résultats ajoutés ou modifiés dynamiquement avec un `MutationObserver` ;
- permet d’activer ou de désactiver le filtre depuis le popup de l’extension ;
- permet de vider tout le panier depuis le popup ou la barre d’actions de `/panier`, après confirmation, en utilisant les boutons de suppression de la page ;
- exporte le panier au format JSON depuis le popup ou directement depuis `/panier` ;
- importe un fichier JSON exporté depuis le popup ou `/panier` et ajoute ses articles via les pages produit du site.

Le filtre ne déduit pas une rupture depuis un prix absent ou depuis un bouton désactivé seul. Une mention comme « Quantité non disponible en magasin », qui peut correspondre à une limite de panier, ne suffit pas à masquer une carte.

## Format des fichiers panier

L’export contient uniquement le nom, l’identifiant, la quantité et l’URL du produit ; aucun cookie ou jeton n’est inclus.

```json
{
  "version": 1,
  "items": [
    {
      "name": "Pommes",
      "productId": "product-1",
      "quantity": 2,
      "url": "https://click-collect.satoriz.fr/produits/Pommes?ref=product-1"
    }
  ]
}
```

L’import accepte ce format, avec au maximum 100 articles et des quantités entières positives. Seules les URL de produits sur `click-collect.satoriz.fr` sont acceptées. Un magasin doit être sélectionné sur le site pour permettre l’ajout au panier.

## Installation pour test

Prérequis : Firefox pour Android, `adb` et `web-ext`.

```sh
web-ext run --target firefox-android --firefox-apk org.mozilla.firefox
```

Sur ordinateur, `web-ext run` permet de charger temporairement l’extension dans Firefox. Pour une distribution, il faudra adapter l’identifiant Gecko et faire valider l’extension par Mozilla.

## Vérifications

```sh
npm ci
npm run check
npm test
npx --yes web-ext@10.10.0 lint
npx --yes web-ext@10.10.0 build --artifacts-dir artifacts
```

## CI

Le workflow `.github/workflows/build.yml` installe les dépendances, exécute les vérifications et les tests, lint l’extension, construit son archive ZIP puis en extrait le contenu à la racine de l’artifact GitHub Actions. `manifest.json` est ainsi présent à la racine du package publié.

## Limites

La détection dépend du balisage et des libellés actuellement utilisés par Satoriz. Elle ne consulte pas d’API privée et ne peut pas déterminer une indisponibilité que le site n’affiche pas. Toute évolution du site peut nécessiter une adaptation des sélecteurs.

Le vidage, l’export et l’import dépendent des contrôles affichés par le site. La barre d’actions apparaît sur `/panier` près du titre « Mon panier » ; l’import reste disponible lorsque le panier est vide. L’import ouvre des onglets temporaires pour les pages produit puis rouvre `/panier` ; il peut signaler des articles non ajoutés si le site refuse l’opération.
