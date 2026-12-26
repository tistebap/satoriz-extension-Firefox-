# Satoriz Extension Firefox

Extension Firefox pour Android destinée à améliorer la recherche sur le site Satoriz en masquant les produits explicitement marqués comme indisponibles.

Le commanditaire indique disposer de l’autorisation nécessaire pour cette prestation. Le filtre fonctionne localement dans le navigateur, sans collecte ni transmission de données. L’extension ne valide ni ne paie de commande.

## Fonctionnement

- repère les cartes contenant un lien `/produits/` ;
- masque les cartes contenant une mention explicite telle que « Article non disponible », « Indisponible » ou « Rupture de stock » ;
- prend en charge les attributs de disponibilité explicitement définis à `false` ou à une valeur de rupture ;
- traite les résultats ajoutés ou modifiés dynamiquement avec un `MutationObserver` ;
- permet d’activer ou de désactiver le filtre depuis le popup de l’extension ;
- permet de vider tout le panier depuis le popup après confirmation, en utilisant les boutons de suppression de la page `/panier`.

Le filtre ne déduit pas une rupture depuis un prix absent ou depuis un bouton désactivé seul. Une mention comme « Quantité non disponible en magasin », qui peut correspondre à une limite de panier, ne suffit pas à masquer une carte.

## Installation pour test

Prérequis : Firefox pour Android, `adb` et `web-ext`.

```sh
web-ext run --target firefox-android --firefox-apk org.mozilla.firefox
```

Sur ordinateur, `web-ext run` permet de charger temporairement l’extension dans Firefox. Pour une distribution, il faudra adapter l’identifiant Gecko et faire valider l’extension par Mozilla.

## Vérifications

```sh
npm run check
npm test
npx --yes web-ext lint
```

## Limites

La détection dépend du balisage et des libellés actuellement utilisés par Satoriz. Elle ne consulte pas d’API privée et ne peut pas déterminer une indisponibilité que le site n’affiche pas. Toute évolution du site peut nécessiter une adaptation des sélecteurs.

Le vidage du panier nécessite d’ouvrir la page `/panier` et dépend des boutons « Supprimer le produit du panier » affichés par le site.
