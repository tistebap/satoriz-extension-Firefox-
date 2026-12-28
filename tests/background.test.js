const test = require("node:test");
const assert = require("node:assert/strict");
const cartApi = require("../src/cart.js");

test("background export télécharge le JSON et libère l’URL", async (t) => {
  const originalBrowser = globalThis.browser;
  const originalURL = globalThis.URL;
  const originalCartApi = globalThis.SatorizCart;
  const listeners = [];
  const downloads = [];
  const revoked = [];

  class MockURL extends originalURL {}
  MockURL.createObjectURL = () => "blob:satoriz-test";
  MockURL.revokeObjectURL = (url) => revoked.push(url);

  globalThis.SatorizCart = cartApi;
  globalThis.URL = MockURL;
  globalThis.browser = {
    runtime: {
      onMessage: {
        addListener(listener) {
          listeners.push(listener);
        }
      }
    },
    downloads: {
      async download(options) {
        downloads.push(options);
      }
    }
  };

  t.after(() => {
    if (originalBrowser === undefined) {
      delete globalThis.browser;
    } else {
      globalThis.browser = originalBrowser;
    }
    globalThis.URL = originalURL;
    if (originalCartApi === undefined) {
      delete globalThis.SatorizCart;
    } else {
      globalThis.SatorizCart = originalCartApi;
    }
    delete require.cache[require.resolve("../background.js")];
  });

  require("../background.js");
  assert.equal(listeners.length, 1);
  const response = await listeners[0]({
    type: "satoriz-download-cart",
    items: [{
      name: "Pommes",
      productId: "product-1",
      quantity: 1,
      url: "https://click-collect.satoriz.fr/produits/Pommes?ref=product-1"
    }]
  });
  assert.deepEqual(response, { ok: true });
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].filename, "satoriz-panier.json");
  assert.equal(downloads[0].saveAs, true);
  assert.deepEqual(revoked, ["blob:satoriz-test"]);
});
