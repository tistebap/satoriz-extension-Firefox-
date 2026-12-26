(() => {
  "use strict";

  const checkbox = document.getElementById("enabled");
  const status = document.getElementById("status");

  function updateStatus() {
    status.textContent = checkbox.checked ? "Filtre actif" : "Filtre désactivé";
  }

  checkbox.addEventListener("change", () => {
    browser.storage.local.set({ enabled: checkbox.checked }).then(updateStatus).catch(() => {
      status.textContent = "Impossible d’enregistrer le réglage.";
    });
  });

  browser.storage.local.get({ enabled: true }).then((settings) => {
    checkbox.checked = settings.enabled !== false;
    updateStatus();
  }).catch(() => {
    status.textContent = "Impossible de charger le réglage.";
  });
})();
