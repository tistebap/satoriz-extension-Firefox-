const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));

test("le manifeste cible uniquement le click & collect Satoriz", () => {
  assert.deepEqual(manifest.permissions, ["storage", "https://click-collect.satoriz.fr/*"]);
  assert.deepEqual(manifest.content_scripts[0].matches, ["https://click-collect.satoriz.fr/*"]);
  assert.equal(manifest.content_scripts[0].js[0], "src/availability.js");
  assert.equal(manifest.content_scripts[0].js[1], "src/content.js");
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
    ...manifest.content_scripts[0].js,
    ...manifest.content_scripts[0].css
  ];
  for (const file of files) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});

test("le contenu ne contient aucun envoi réseau", () => {
  const source = fs.readFileSync(path.join(root, "src/content.js"), "utf8");
  assert.equal(/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(source), false);
});
