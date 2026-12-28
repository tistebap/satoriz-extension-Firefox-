(() => {
  "use strict";

  const cartApi = globalThis.SatorizCart;
  const cartUrl = `${cartApi.siteOrigin}/panier`;
  const pollDelay = 250;
  const pageTimeout = 15000;
  const saveDelay = 500;
  let importRunning = false;

  function sleep(delay) {
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  async function sendWhenReady(tabId, item) {
    const deadline = Date.now() + pageTimeout;
    while (Date.now() < deadline) {
      try {
        const result = await browser.tabs.sendMessage(tabId, {
          type: "satoriz-add-cart-item",
          item
        });
        if (result !== undefined) {
          return result;
        }
      } catch {}
      await sleep(pollDelay);
    }
    throw new Error("La page produit ne répond pas.");
  }

  async function importCart(input) {
    const items = cartApi.normalizeItems(input);
    if (importRunning) {
      throw new Error("Un import est déjà en cours.");
    }
    if (items.length === 0) {
      return { ok: true, added: 0, failed: [] };
    }

    importRunning = true;
    const failed = [];
    let added = 0;
    try {
      for (const item of items) {
        let tab = null;
        try {
          tab = await browser.tabs.create({ url: item.url });
          const result = await sendWhenReady(tab.id, item);
          if (!result?.ok) {
            throw new Error(result?.error || "Impossible d’ajouter cet article.");
          }
          added += result.added || item.quantity;
        } catch (error) {
          failed.push({
            productId: item.productId,
            name: item.name,
            error: error?.message || "Ajout impossible."
          });
        } finally {
          if (tab?.id !== undefined) {
            await sleep(saveDelay);
            await browser.tabs.remove(tab.id).catch(() => {});
          }
        }
      }
      await browser.tabs.create({ url: cartUrl }).catch(() => {});
      return { ok: failed.length === 0, added, failed };
    } finally {
      importRunning = false;
    }
  }

  async function downloadCart(items) {
    const blob = new Blob([cartApi.serializeCart(items)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      await browser.downloads.download({
        url,
        filename: "satoriz-panier.json",
        saveAs: true
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message?.type === "satoriz-download-cart") {
      return downloadCart(message.items)
        .then(() => ({ ok: true }))
        .catch((error) => ({
          ok: false,
          error: error?.message || "L’export du panier a échoué."
        }));
    }
    if (message?.type !== "satoriz-import-cart") {
      return undefined;
    }
    return importCart(message.items).catch((error) => ({
      ok: false,
      error: error?.message || "L’import du panier a échoué."
    }));
  });
})();
