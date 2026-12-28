(() => {
  "use strict";

  const api = globalThis.SatorizAvailability;
  const cartApi = globalThis.SatorizCart;
  const hiddenClass = "satoriz-availability-hidden";
  const hiddenAttribute = "data-satoriz-availability-hidden";
  let enabled = true;
  let scanTimer = null;
  let clearCartPromise = null;
  let inlineCartOperation = false;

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

  function clearCart() {
    if (!clearCartPromise) {
      clearCartPromise = Promise.resolve()
        .then(() => cartApi.clearCart(document))
        .finally(() => {
          clearCartPromise = null;
        });
    }
    return clearCartPromise;
  }

  function findCartHeading() {
    return Array.from(document.querySelectorAll("h1")).find((heading) => (
      String(heading.textContent || "").toLowerCase().includes("mon panier")
    ));
  }

  function updateCartActions(container) {
    const hasItems = Boolean(document.querySelector(cartApi.removeButtonSelector));
    const clearButton = container.querySelector("#satoriz-clear-cart-button");
    const exportButton = container.querySelector("#satoriz-export-cart-button");
    const importButton = container.querySelector("#satoriz-import-cart-button");
    const clearDisabled = inlineCartOperation || !hasItems;
    const exportDisabled = inlineCartOperation;
    const importDisabled = inlineCartOperation;
    if (clearButton && clearButton.disabled !== clearDisabled) {
      clearButton.disabled = clearDisabled;
    }
    if (exportButton && exportButton.disabled !== exportDisabled) {
      exportButton.disabled = exportDisabled;
    }
    if (importButton && importButton.disabled !== importDisabled) {
      importButton.disabled = importDisabled;
    }
  }

  function setInlineCartBusy(busy) {
    inlineCartOperation = busy;
    const container = document.querySelector("[data-satoriz-cart-actions]");
    if (container) {
      updateCartActions(container);
    }
  }

  function createCartActionButton(id, label, className) {
    const button = document.createElement("button");
    button.id = id;
    button.type = "button";
    button.className = className;
    button.textContent = label;
    return button;
  }

  function syncCartActions() {
    const selector = "[data-satoriz-cart-actions]";
    const existing = document.querySelector(selector);
    if (!cartApi.isCartPath(globalThis.location?.pathname)) {
      existing?.remove();
      return;
    }
    if (existing) {
      updateCartActions(existing);
      return;
    }
    const heading = findCartHeading();
    if (!heading) {
      return;
    }

    const container = document.createElement("div");
    container.className = "satoriz-cart-actions";
    container.setAttribute("data-satoriz-cart-actions", "true");
    const clearButton = createCartActionButton(
      "satoriz-clear-cart-button",
      "Vider le panier",
      "satoriz-cart-action satoriz-clear-cart-button"
    );
    const exportButton = createCartActionButton(
      "satoriz-export-cart-button",
      "Exporter mon panier",
      "satoriz-cart-action"
    );
    const importButton = createCartActionButton(
      "satoriz-import-cart-button",
      "Importer une liste à ajouter",
      "satoriz-cart-action"
    );
    const fileInput = document.createElement("input");
    fileInput.id = "satoriz-import-file";
    fileInput.type = "file";
    fileInput.accept = ".json,application/json";
    fileInput.hidden = true;
    const status = document.createElement("span");
    status.className = "satoriz-cart-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    container.appendChild(clearButton);
    container.appendChild(exportButton);
    container.appendChild(importButton);
    container.appendChild(fileInput);
    container.appendChild(status);

    clearButton.addEventListener("click", async () => {
      if (inlineCartOperation || !window.confirm("Supprimer tous les articles du panier Satoriz ?")) {
        return;
      }
      setInlineCartBusy(true);
      status.textContent = "Suppression…";
      try {
        const result = await clearCart();
        status.textContent = result.clicks === 0 ? "Panier déjà vide." : "Panier vidé.";
      } catch (error) {
        status.textContent = error?.message || "Impossible de vider le panier.";
      } finally {
        setInlineCartBusy(false);
      }
    });

    exportButton.addEventListener("click", async () => {
      if (inlineCartOperation) {
        return;
      }
      setInlineCartBusy(true);
      status.textContent = "Export…";
      try {
        const items = cartApi.getCartItems(document);
        const result = await browser.runtime.sendMessage({ type: "satoriz-download-cart", items });
        if (!result?.ok) {
          throw new Error(result?.error || "Impossible d’exporter le panier.");
        }
        status.textContent = `Panier exporté (${items.length} article(s)).`;
      } catch (error) {
        status.textContent = error?.message || "Impossible d’exporter le panier.";
      } finally {
        setInlineCartBusy(false);
      }
    });

    importButton.addEventListener("click", () => {
      if (!inlineCartOperation) {
        fileInput.click();
      }
    });

    fileInput.addEventListener("change", async () => {
      if (inlineCartOperation) {
        return;
      }
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (!file) {
        return;
      }
      setInlineCartBusy(true);
      try {
        if (file.size > 1024 * 1024) {
          throw new Error("Le fichier ne doit pas dépasser 1 Mo.");
        }
        const items = cartApi.parseImport(await file.text());
        if (items.length === 0) {
          status.textContent = "La liste est vide.";
          return;
        }
        const count = items.reduce((total, item) => total + item.quantity, 0);
        if (!window.confirm(`Ajouter ${count} article(s) au panier Satoriz ?`)) {
          return;
        }
        status.textContent = "Import…";
        const result = await browser.runtime.sendMessage({ type: "satoriz-import-cart", items });
        if (result?.error) {
          throw new Error(result.error);
        }
        const failed = result?.failed || [];
        if (!result || (!result.ok && failed.length === 0)) {
          throw new Error("L’import du panier a échoué.");
        }
        status.textContent = failed.length > 0
          ? `Import terminé avec ${failed.length} erreur(s).`
          : `Panier importé (${result.added || 0} article(s)).`;
      } catch (error) {
        status.textContent = error?.message || "Impossible d’importer la liste.";
      } finally {
        setInlineCartBusy(false);
      }
    });

    const header = heading.parentElement;
    if (header?.parentElement) {
      header.parentElement.insertBefore(container, header.nextSibling);
    } else {
      heading.insertAdjacentElement("afterend", container);
    }
    updateCartActions(container);
  }

  function scan() {
    scanTimer = null;
    syncCartActions();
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
  window.addEventListener("popstate", scheduleScan);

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
      return cartResponse(clearCart);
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
