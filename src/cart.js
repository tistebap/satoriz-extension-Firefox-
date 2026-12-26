(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SatorizCart = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const removeButtonSelector = '[aria-label="Supprimer le produit du panier"]';
  const defaultDelay = 250;
  const defaultMaxClicks = 100;

  function isCartPath(pathname) {
    return String(pathname || "").replace(/\/+$/, "") === "/panier";
  }

  function defaultSleep(delay) {
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  async function clearCart(root, options = {}) {
    const target = root || globalThis.document;
    const sleep = options.sleep || defaultSleep;
    const delay = options.delay ?? defaultDelay;
    const maxClicks = options.maxClicks ?? defaultMaxClicks;
    let clicks = 0;

    if (!target) {
      throw new Error("Page introuvable.");
    }

    while (clicks < maxClicks) {
      const button = target.querySelector(removeButtonSelector);
      if (!button) {
        return { cleared: true, clicks };
      }
      button.click();
      clicks += 1;
      await sleep(delay);
    }

    if (!target.querySelector(removeButtonSelector)) {
      return { cleared: true, clicks };
    }
    throw new Error("La suppression du panier est incomplète.");
  }

  return { clearCart, isCartPath, removeButtonSelector };
});
