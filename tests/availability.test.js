const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeText,
  hasUnavailableText,
  hasUnavailableAttribute,
  isUnavailableCard
} = require("../src/availability.js");

test("normalizeText ignore la casse, les accents et les espaces", () => {
  assert.equal(normalizeText("  Article   NON   Disponible  "), "article non disponible");
  assert.equal(normalizeText("Stock ÉPUISÉ"), "stock epuise");
});

test("hasUnavailableText détecte les mentions explicites", () => {
  for (const text of [
    "Article non disponible",
    "Produit indisponible",
    "Rupture de stock",
    "Stock épuisé",
    "Hors stock"
  ]) {
    assert.equal(hasUnavailableText(text), true, text);
  }
});

test("hasUnavailableText ne confond pas disponibilité et limite de quantité", () => {
  assert.equal(hasUnavailableText("Disponible"), false);
  assert.equal(hasUnavailableText("Ajouter au panier"), false);
  assert.equal(hasUnavailableText("Quantité non disponible en magasin"), false);
  assert.equal(hasUnavailableText("Quantité non disponible en magasin — Article non disponible"), true);
});

test("hasUnavailableAttribute détecte les états explicites", () => {
  assert.equal(hasUnavailableAttribute([{ name: "data-available", value: "false" }]), true);
  assert.equal(hasUnavailableAttribute([{ name: "data-buyable", value: "0" }]), true);
  assert.equal(hasUnavailableAttribute([{ name: "aria-label", value: "Article non disponible" }]), true);
  assert.equal(hasUnavailableAttribute([{ name: "data-available", value: "true" }]), false);
  assert.equal(hasUnavailableAttribute([{ name: "aria-disabled", value: "true" }]), false);
});

test("isUnavailableCard examine le texte et les attributs des descendants", () => {
  const card = {
    textContent: "Produit disponible",
    attributes: [],
    querySelectorAll: () => [
      { attributes: [{ name: "data-stock", value: "out-of-stock" }] }
    ]
  };
  assert.equal(isUnavailableCard(card), true);
  assert.equal(isUnavailableCard(null), false);
});
