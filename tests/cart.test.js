const test = require("node:test");
const assert = require("node:assert/strict");
const { clearCart, isCartPath, removeButtonSelector } = require("../src/cart.js");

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

test("isCartPath reconnaît uniquement la page du panier", () => {
  assert.equal(isCartPath("/panier"), true);
  assert.equal(isCartPath("/panier/"), true);
  assert.equal(isCartPath("/"), false);
  assert.equal(isCartPath("/mon-compte/commandes"), false);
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
