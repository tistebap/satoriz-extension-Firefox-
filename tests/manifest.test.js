const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));

test("le manifeste cible uniquement le click & collect Satoriz", () => {
  assert.deepEqual(manifest.permissions, ["storage", "downloads", "tabs", "https://click-collect.satoriz.fr/*"]);
  assert.deepEqual(manifest.background.scripts, ["src/cart.js", "background.js"]);
  assert.deepEqual(manifest.content_scripts[0].matches, ["https://click-collect.satoriz.fr/*"]);
  assert.deepEqual(manifest.content_scripts[0].js, [
    "src/availability.js",
    "src/cart.js",
    "src/content.js"
  ]);
});

test("le manifeste déclare ne collecter aucune donnée", () => {
  assert.deepEqual(
    manifest.browser_specific_settings.gecko.data_collection_permissions.required,
    ["none"]
  );
});

test("les fichiers déclarés par le manifeste existent", () => {
  const files = [
    manifest.browser_action.default_popup,
    ...manifest.background.scripts,
    ...manifest.content_scripts[0].js,
    ...manifest.content_scripts[0].css
  ];
  for (const file of files) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});

test("les scripts de contenu ne contiennent aucun envoi réseau", () => {
  for (const file of [...manifest.content_scripts[0].js, ...manifest.background.scripts]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.equal(/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(source), false, file);
  }
});
