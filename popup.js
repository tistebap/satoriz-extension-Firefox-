(() => {
  "use strict";

  const checkbox = document.getElementById("enabled");
  const status = document.getElementById("status");
  const clearCartButton = document.getElementById("clear-cart");
  const exportCartButton = document.getElementById("export-cart");
  const importCartButton = document.getElementById("import-cart");
  const importFileInput = document.getElementById("import-file");
  const cartApi = globalThis.SatorizCart;
  let cartOperation = false;

  function updateStatus() {
    status.textContent = checkbox.checked ? "Filtre actif" : "Filtre désactivé";
  }

  function beginCartOperation() {
    if (cartOperation) {
      return false;
    }
    cartOperation = true;
    clearCartButton.disabled = true;
    exportCartButton.disabled = true;
    importCartButton.disabled = true;
    return true;
  }

  function endCartOperation() {
    cartOperation = false;
    clearCartButton.disabled = false;
    exportCartButton.disabled = false;
    importCartButton.disabled = false;
  }

  async function getActiveTab() {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || tab.id === undefined) {
      throw new Error("Aucun onglet actif.");
    }
    return tab;
  }

  async function downloadCart(items) {
    const blob = new Blob([cartApi.serializeCart(items)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      if (browser.downloads?.download) {
        await browser.downloads.download({
          url,
          filename: "satoriz-panier.json",
          saveAs: true
        });
        return;
      }
      const link = document.createElement("a");
      link.href = url;
      link.download = "satoriz-panier.json";
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  checkbox.addEventListener("change", () => {
    browser.storage.local.set({ enabled: checkbox.checked }).then(updateStatus).catch(() => {
      status.textContent = "Impossible d’enregistrer le réglage.";
    });
  });

  exportCartButton.addEventListener("click", async () => {
    if (!beginCartOperation()) {
      return;
    }
    status.textContent = "Export du panier…";
    try {
      const tab = await getActiveTab();
      const result = await browser.tabs.sendMessage(tab.id, { type: "satoriz-export-cart" });
      if (!result?.ok) {
        throw new Error(result?.error || "Impossible de lire le panier.");
      }
      await downloadCart(result.items);
      status.textContent = `Panier exporté (${result.items.length} article(s)).`;
    } catch (error) {
      status.textContent = error?.message || "Impossible d’exporter le panier. Ouvrez la page Mon panier.";
    } finally {
      endCartOperation();
    }
  });

  importCartButton.addEventListener("click", () => {
    if (!cartOperation) {
      importFileInput.click();
    }
  });

  importFileInput.addEventListener("change", async () => {
    if (!beginCartOperation()) {
      return;
    }
    try {
      const file = importFileInput.files?.[0];
      importFileInput.value = "";
      if (!file) {
        return;
      }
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
      status.textContent = "Import du panier…";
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
      endCartOperation();
    }
  });

  clearCartButton.addEventListener("click", async () => {
    if (cartOperation || !window.confirm("Supprimer tous les articles du panier Satoriz ?")) {
      return;
    }
    if (!beginCartOperation()) {
      return;
    }
    status.textContent = "Suppression du panier…";
    try {
      const tab = await getActiveTab();
      const result = await browser.tabs.sendMessage(tab.id, { type: "satoriz-clear-cart" });
      if (!result?.ok) {
        status.textContent = result?.error || "Impossible de vider le panier.";
        return;
      }
      status.textContent = result.clicks === 0 ? "Panier déjà vide." : "Panier vidé.";
    } catch {
      status.textContent = "Impossible de vider le panier. Ouvrez la page Mon panier Satoriz et réessayez.";
    } finally {
      endCartOperation();
    }
  });

  browser.storage.local.get({ enabled: true }).then((settings) => {
    checkbox.checked = settings.enabled !== false;
    updateStatus();
  }).catch(() => {
    status.textContent = "Impossible de charger le réglage.";
  });
})();
