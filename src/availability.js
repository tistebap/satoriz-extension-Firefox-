(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SatorizAvailability = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const unavailablePatterns = [
    /\barticle non disponible\b/,
    /\bproduit non disponible\b/,
    /\bindisponible\b/,
    /\brupture de stock\b/,
    /\bstock epuise\b/,
    /\bepuise\b/,
    /\bhors stock\b/,
    /\bnon disponible\b/
  ];
  const availabilityAttributes = new Set([
    "data-available",
    "data-buyable",
    "data-in-stock",
    "data-stock",
    "data-availability"
  ]);
  const unavailableValues = new Set([
    "false",
    "0",
    "out",
    "out-of-stock",
    "out of stock",
    "unavailable",
    "indisponible",
    "non disponible",
    "non-disponible"
  ]);

  function normalizeText(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasUnavailableText(value) {
    const text = normalizeText(value).replace(
      /\bquantite non disponible(?: en magasin)?\b/g,
      " "
    );
    return unavailablePatterns.some((pattern) => pattern.test(text));
  }

  function hasUnavailableAttribute(attributes) {
    return Array.from(attributes).some((attribute) => {
      const name = String(attribute.name).toLowerCase();
      const value = normalizeText(attribute.value);
      if (["aria-label", "title", "data-tooltip", "data-label"].includes(name)) {
        return hasUnavailableText(value);
      }
      return availabilityAttributes.has(name) && unavailableValues.has(value);
    });
  }

  function getAttributes(card) {
    const elements = [card];
    if (typeof card.querySelectorAll === "function") {
      elements.push(...card.querySelectorAll("*"));
    }
    return elements.flatMap((element) => Array.from(element.attributes || []));
  }

  function isUnavailableCard(card) {
    if (!card) {
      return false;
    }
    return hasUnavailableText(card.textContent) || hasUnavailableAttribute(getAttributes(card));
  }

  return {
    normalizeText,
    hasUnavailableText,
    hasUnavailableAttribute,
    isUnavailableCard
  };
});
