const test = require("node:test");
const assert = require("node:assert/strict");
const {
  addCartItem,
  clearCart,
  getCartItems,
  isCartPath,
  isProductPath,
  normalizeItems,
  parseImport,
  serializeCart,
  removeButtonSelector
} = require("../src/cart.js");

const siteOrigin = "https://click-collect.satoriz.fr";

function productUrl(id = "product-1", name = "Produit") {
  return `${siteOrigin}/produits/${encodeURIComponent(name)}?ref=${encodeURIComponent(id)}`;
}

function createCart(initialCount) {
  let remaining = initialCount;
  let clicks = 0;
  const root = {
    querySelector(selector) {
      assert.equal(selector, removeButtonSelector);
      if (remaining === 0) {
        return null;
      }
      return {
        click() {
          remaining -= 1;
          clicks += 1;
        }
      };
    }
  };
  return { root, getClicks: () => clicks };
}

function createExportRoot() {
  const href = "/produits/Pommes?ref=product-1&famId=1";
  const input = { value: "2" };
  const link = {
    textContent: "  Pommes   bio ",
    href,
    getAttribute: () => href
  };
  let button;
  const row = {
    querySelector(selector) {
      if (selector === 'a[href*="/produits/"]') {
        return link;
      }
      if (selector === "input") {
        return input;
      }
      if (selector === removeButtonSelector) {
        return button;
      }
      return null;
    }
  };
  button = { parentElement: row };
  return {
    querySelectorAll(selector) {
      assert.equal(selector, removeButtonSelector);
      return [button];
    }
  };
}

function createProductRoot({ initialQuantity = 0, withAddButton = true } = {}) {
  const input = {
    value: initialQuantity > 0 ? String(initialQuantity) : "",
    events: [],
    dispatchEvent(event) {
      this.events.push(event.type);
    }
  };
  const root = {
    addClicked: false,
    querySelector(selector) {
      if (selector.includes("input") && (initialQuantity > 0 || root.addClicked)) {
        return input;
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector !== "button" || !withAddButton || root.addClicked) {
        return [];
      }
      return [{
        textContent: "Ajouter au panier",
        getAttribute: () => "Ajouter au panier",
        click() {
          root.addClicked = true;
          input.value = "1";
        }
      }];
    }
  };
  return { root, input };
}

test("isCartPath reconnaît uniquement la page du panier", () => {
  assert.equal(isCartPath("/panier"), true);
  assert.equal(isCartPath("/panier/"), true);
  assert.equal(isCartPath("/"), false);
  assert.equal(isCartPath("/mon-compte/commandes"), false);
});

test("isProductPath reconnaît les pages produit", () => {
  assert.equal(isProductPath("/produits/Pommes"), true);
  assert.equal(isProductPath("/panier"), false);
});

test("parseImport lit et serializeCart produit un aller-retour JSON", () => {
  const items = parseImport(JSON.stringify({
    version: 1,
    items: [{
      name: " Pommes ",
      productId: "product-1",
      quantity: 2,
      url: productUrl("product-1", "Pommes")
    }]
  }));
  assert.equal(items[0].name, "Pommes");
  assert.equal(items[0].productId, "product-1");
  assert.equal(items[0].quantity, 2);
  assert.deepEqual(parseImport(serializeCart(items)), items);
});

test("normalizeItems refuse les URL externes et les quantités invalides", () => {
  assert.throws(
    () => normalizeItems([{ productId: "product-1", url: "https://example.com/produits/x?ref=product-1" }]),
    /Satoriz/
  );
  assert.throws(
    () => normalizeItems([{ productId: "product-1", quantity: 0, url: productUrl() }]),
    /Quantité invalide/
  );
  assert.throws(() => parseImport("{"), /JSON est invalide/);
});

test("getCartItems lit les articles et leurs quantités depuis le panier", () => {
  const items = getCartItems(createExportRoot());
  assert.equal(items.length, 1);
  assert.equal(items[0].name, "Pommes bio");
  assert.equal(items[0].productId, "product-1");
  assert.equal(items[0].quantity, 2);
  assert.equal(items[0].url, `${siteOrigin}/produits/Pommes?ref=product-1&famId=1`);
});

test("addCartItem ajoute un nouvel article et règle sa quantité", async () => {
  const { root, input } = createProductRoot();
  const result = await addCartItem(root, {
    name: "Pommes",
    productId: "product-1",
    quantity: 3,
    url: productUrl("product-1", "Pommes")
  }, { sleep: async () => {} });
  assert.equal(root.addClicked, true);
  assert.equal(input.value, "3");
  assert.deepEqual(input.events, ["input", "change", "blur"]);
  assert.deepEqual(result, { productId: "product-1", added: 3 });
});

test("addCartItem ajoute la quantité demandée à un article déjà présent", async () => {
  const { root, input } = createProductRoot({ initialQuantity: 2, withAddButton: false });
  await addCartItem(root, {
    name: "Pommes",
    productId: "product-1",
    quantity: 3,
    url: productUrl("product-1", "Pommes")
  }, { sleep: async () => {} });
  assert.equal(input.value, "5");
});

test("addCartItem signale un produit dont l’ajout ne peut pas être confirmé", async () => {
  const root = {
    querySelector: () => null,
    querySelectorAll: () => []
  };
  await assert.rejects(
    addCartItem(root, { productId: "product-1", url: productUrl() }, { sleep: async () => {} }),
    /confirmer l’ajout/
  );
});

test("clearCart supprime les articles un par un jusqu’au panier vide", async () => {
  const cart = createCart(3);
  let waits = 0;
  const result = await clearCart(cart.root, {
    sleep: async () => {
      waits += 1;
    }
  });
  assert.deepEqual(result, { cleared: true, clicks: 3 });
  assert.equal(cart.getClicks(), 3);
  assert.equal(waits, 3);
});

test("clearCart ne fait rien lorsque le panier est déjà vide", async () => {
  const cart = createCart(0);
  const result = await clearCart(cart.root, { sleep: async () => {} });
  assert.deepEqual(result, { cleared: true, clicks: 0 });
  assert.equal(cart.getClicks(), 0);
});

test("clearCart signale une suppression qui ne progresse pas", async () => {
  const root = {
    querySelector() {
      return { click() {} };
    }
  };
  await assert.rejects(
    clearCart(root, { maxClicks: 2, sleep: async () => {} }),
    /suppression du panier est incomplète/
  );
});
