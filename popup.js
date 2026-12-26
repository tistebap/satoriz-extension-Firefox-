(() => {
  "use strict";

  const checkbox = document.getElementById("enabled");
  const status = document.getElementById("status");
  const clearCartButton = document.getElementById("clear-cart");

  function updateStatus() {
    status.textContent = checkbox.checked ? "Filtre actif" : "Filtre désactivé";
  }

  checkbox.addEventListener("change", () => {
    browser.storage.local.set({ enabled: checkbox.checked }).then(updateStatus).catch(() => {
      status.textContent = "Impossible d’enregistrer le réglage.";
    });
  });

  clearCartButton.addEventListener("click", async () => {
    if (!window.confirm("Supprimer tous les articles du panier Satoriz ?")) {
      return;
    }
    clearCartButton.disabled = true;
    status.textContent = "Suppression du panier…";
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab?.id) {
        throw new Error("Aucun onglet actif.");
      }
      const result = await browser.tabs.sendMessage(tab.id, { type: "satoriz-clear-cart" });
      if (!result?.ok) {
        status.textContent = result?.error || "Impossible de vider le panier.";
        return;
      }
      status.textContent = result.clicks === 0 ? "Panier déjà vide." : "Panier vidé.";
    } catch {
      status.textContent = "Impossible de vider le panier. Ouvrez la page Mon panier Satoriz et réessayez.";
    } finally {
      clearCartButton.disabled = false;
    }
  });

  browser.storage.local.get({ enabled: true }).then((settings) => {
    checkbox.checked = settings.enabled !== false;
    updateStatus();
  }).catch(() => {
    status.textContent = "Impossible de charger le réglage.";
  });
})();
