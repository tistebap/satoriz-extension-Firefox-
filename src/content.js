(() => {
  "use strict";

  const api = globalThis.SatorizAvailability;
  const cartApi = globalThis.SatorizCart;
  const hiddenClass = "satoriz-availability-hidden";
  const hiddenAttribute = "data-satoriz-availability-hidden";
  let enabled = true;
  let scanTimer = null;

  function findProductCards() {
    const cards = new Set();
    document.querySelectorAll('a[href*="/produits/"]').forEach((link) => {
      const card = link.closest('[data-slot="root"]');
      if (card && card.querySelector("h3")) {
        cards.add(card);
      }
    });
    return cards;
  }

  function setCardHidden(card, hidden) {
    if (hidden) {
      if (!card.classList.contains(hiddenClass)) {
        card.classList.add(hiddenClass);
      }
      if (card.getAttribute(hiddenAttribute) !== "true") {
        card.setAttribute(hiddenAttribute, "true");
      }
      return;
    }
    if (card.classList.contains(hiddenClass)) {
      card.classList.remove(hiddenClass);
    }
    if (card.hasAttribute(hiddenAttribute)) {
      card.removeAttribute(hiddenAttribute);
    }
  }

  function scan() {
    scanTimer = null;
    const productCards = findProductCards();
    const cards = new Set(productCards);
    document.querySelectorAll(`[${hiddenAttribute}]`).forEach((card) => cards.add(card));
    cards.forEach((card) => {
      const hidden = enabled && productCards.has(card) && api.isUnavailableCard(card);
      setCardHidden(card, hidden);
    });
  }

  function scheduleScan() {
    if (scanTimer !== null) {
      return;
    }
    scanTimer = setTimeout(scan, 50);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "aria-disabled",
      "aria-label",
      "title",
      "data-available",
      "data-buyable",
      "data-in-stock",
      "data-stock",
      "data-availability",
      "data-tooltip",
      "data-label"
    ]
  });

  function cartResponse(callback) {
    return Promise.resolve()
      .then(callback)
      .then((result) => ({ ok: true, ...result }))
      .catch((error) => ({
        ok: false,
        error: error?.message || "L’action sur le panier a échoué."
      }));
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message?.type === "satoriz-export-cart") {
      if (!cartApi.isCartPath(globalThis.location?.pathname)) {
        return Promise.resolve({ ok: false, error: "Ouvrez la page Mon panier." });
      }
      return cartResponse(() => ({ items: cartApi.getCartItems(document) }));
    }
    if (message?.type === "satoriz-add-cart-item") {
      if (!cartApi.isProductPath(globalThis.location?.pathname)) {
        return Promise.resolve({ ok: false, error: "La page produit est introuvable." });
      }
      return cartResponse(() => cartApi.addCartItem(document, message.item));
    }
    if (message?.type === "satoriz-clear-cart") {
      if (!cartApi.isCartPath(globalThis.location?.pathname)) {
        return Promise.resolve({ ok: false, error: "Ouvrez la page Mon panier." });
      }
      return cartResponse(() => cartApi.clearCart(document));
    }
    return undefined;
  });

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && changes.enabled) {
      enabled = changes.enabled.newValue !== false;
      scheduleScan();
    }
  });

  browser.storage.local.get({ enabled: true }).then((settings) => {
    enabled = settings.enabled !== false;
    scheduleScan();
  }).catch(scheduleScan);

  scan();
})();
