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

  const siteOrigin = "https://click-collect.satoriz.fr";
  const removeButtonSelector = '[aria-label="Supprimer le produit du panier"]';
  const defaultDelay = 250;
  const defaultMaxClicks = 100;
  const maxImportItems = 100;

  function isCartPath(pathname) {
    return String(pathname || "").replace(/\/+$/, "") === "/panier";
  }

  function isProductPath(pathname) {
    return String(pathname || "").startsWith("/produits/");
  }

  function defaultSleep(delay) {
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  function normalizeLabel(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeItem(item) {
    if (!item || typeof item !== "object") {
      throw new Error("Article invalide.");
    }
    const quantity = item.quantity === undefined ? 1 : Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new Error("Quantité invalide.");
    }
    const name = String(item.name || "").trim();
    const requestedId = String(item.productId || item.id || item.ref || "").trim();
    const fallbackUrl = requestedId
      ? `/produits/${encodeURIComponent(name || requestedId)}?ref=${encodeURIComponent(requestedId)}`
      : "";
    let url;
    try {
      url = new URL(item.url ? String(item.url) : fallbackUrl, siteOrigin);
    } catch {
      throw new Error("URL de produit invalide.");
    }
    if (url.origin !== siteOrigin || !url.pathname.startsWith("/produits/")) {
      throw new Error("Seules les URL de produits Satoriz sont acceptées.");
    }
    const productId = url.searchParams.get("ref") || requestedId;
    if (!productId) {
      throw new Error("Identifiant de produit manquant.");
    }
    if (!url.searchParams.has("ref")) {
      url.searchParams.set("ref", productId);
    }
    return {
      name: name || productId,
      productId,
      quantity,
      url: url.href
    };
  }

  function normalizeItems(input) {
    const items = Array.isArray(input) ? input : input?.items;
    if (!Array.isArray(items)) {
      throw new Error("Le fichier doit contenir une liste d’articles.");
    }
    if (!Array.isArray(input) && input?.version !== undefined && input.version !== 1) {
      throw new Error("Version du fichier non prise en charge.");
    }
    if (items.length > maxImportItems) {
      throw new Error("La liste ne peut pas contenir plus de 100 articles.");
    }
    return items.map(normalizeItem);
  }

  function parseImport(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Le fichier JSON est invalide.");
    }
    return normalizeItems(data);
  }

  function serializeCart(items) {
    return JSON.stringify({ version: 1, items: normalizeItems(items) }, null, 2);
  }

  function readQuantity(input) {
    const value = Number(input?.value ?? input?.getAttribute?.("value"));
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  }

  function findCartRow(button, root) {
    let element = button;
    while (element && element !== root) {
      if (typeof element.querySelector === "function") {
        const link = element.querySelector('a[href*="/produits/"]');
        const input = element.querySelector("input");
        if (link && (input || element.querySelector(removeButtonSelector))) {
          return { link, input };
        }
      }
      element = element.parentElement;
    }
    return null;
  }

  function getCartItems(root) {
    const target = root || globalThis.document;
    const buttons = Array.from(target.querySelectorAll(removeButtonSelector));
    const items = buttons.map((button) => {
      const row = findCartRow(button, target);
      if (!row) {
        throw new Error("Impossible de lire un article du panier.");
      }
      const href = row.link.getAttribute("href") || row.link.href;
      const url = new URL(href, siteOrigin);
      return {
        name: String(row.link.textContent || "").replace(/\s+/g, " ").trim(),
        productId: url.searchParams.get("ref") || "",
        quantity: readQuantity(row.input) || 1,
        url: url.href
      };
    });
    return normalizeItems(items);
  }

  function findActionButton(root, labels) {
    const candidates = labels.map(normalizeLabel);
    return Array.from(root.querySelectorAll("button")).find((button) => {
      const label = normalizeLabel(`${button.getAttribute("aria-label") || ""} ${button.textContent || ""}`);
      return candidates.some((candidate) => label.includes(candidate));
    }) || null;
  }

  function findQuantityInput(root) {
    return root.querySelector('input[role="spinbutton"], input[type="number"], input[inputmode="numeric"]');
  }

  function findProductScope(root, productName) {
    const normalizedName = normalizeLabel(productName);
    const heading = Array.from(root.querySelectorAll("h1")).find((element) => (
      normalizedName && normalizeLabel(element.textContent).includes(normalizedName)
    ));
    if (!heading) {
      return root;
    }
    let element = heading;
    while (element && element !== root) {
      if (findActionButton(element, ["ajouter au panier"])) {
        return element;
      }
      element = element.parentElement;
    }
    return root;
  }

  function setQuantityInput(input, value) {
    const inputPrototype = globalThis.HTMLInputElement?.prototype;
    const setter = inputPrototype
      ? Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set
      : null;
    if (setter) {
      setter.call(input, String(value));
    } else {
      input.value = String(value);
    }
    if (typeof globalThis.Event === "function") {
      input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
      input.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
      input.dispatchEvent(new globalThis.Event("blur", { bubbles: true }));
    }
  }

  async function waitFor(getValue, sleep, timeout, pollDelay) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const value = getValue();
      if (value) {
        return value;
      }
      await sleep(pollDelay);
    }
    return getValue();
  }

  async function addCartItem(root, item, options = {}) {
    const target = root || globalThis.document;
    const sleep = options.sleep || defaultSleep;
    const delay = options.delay ?? 100;
    const timeout = options.timeout ?? 5000;
    const pollDelay = options.pollDelay ?? 100;
    const normalized = normalizeItems([item])[0];
    const scope = findProductScope(target, normalized.name);
    let input = findQuantityInput(scope) || findQuantityInput(target);
    let currentQuantity = readQuantity(input);
    let initialClick = false;
    const addButton = findActionButton(scope, ["ajouter au panier"]);

    if (addButton && currentQuantity === 0) {
      addButton.click();
      initialClick = true;
      await sleep(delay);
      input = await waitFor(
        () => findQuantityInput(scope) || findQuantityInput(target),
        sleep,
        timeout,
        pollDelay
      );
      currentQuantity = readQuantity(input) || 1;
    }

    if (!input || (!initialClick && currentQuantity === 0)) {
      throw new Error("Impossible de confirmer l’ajout au panier.");
    }

    const remaining = normalized.quantity - (initialClick ? 1 : 0);
    if (remaining > 0) {
      const nextQuantity = currentQuantity + remaining;
      if (!Number.isSafeInteger(nextQuantity)) {
        throw new Error("Quantité totale invalide.");
      }
      setQuantityInput(input, nextQuantity);
      await sleep(delay);
    }
    return { productId: normalized.productId, added: normalized.quantity };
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

  return {
    addCartItem,
    clearCart,
    getCartItems,
    isCartPath,
    isProductPath,
    normalizeItems,
    parseImport,
    serializeCart,
    siteOrigin,
    removeButtonSelector
  };
});
