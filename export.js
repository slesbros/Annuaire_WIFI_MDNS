const EXPORT_DB = "annuaire-db";
const EXPORT_STORE = "handles";
const EXPORT_HANDLE_KEY = "export-file";
const EXPORT_FILENAME = "annuaire.json";
const EXPORT_INFO_KEY = "annuaire-export-info";

async function getExportJson() {
  const personnes = await loadPersonnes();
  return JSON.stringify(personnes, null, 2);
}

function openExportDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(EXPORT_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(EXPORT_STORE)) {
        db.createObjectStore(EXPORT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getStoredFileHandle() {
  try {
    const db = await openExportDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(EXPORT_STORE, "readonly");
      const request = tx.objectStore(EXPORT_STORE).get(EXPORT_HANDLE_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

async function storeFileHandle(handle) {
  const db = await openExportDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(EXPORT_STORE, "readwrite");
    const request = tx.objectStore(EXPORT_STORE).put(handle, EXPORT_HANDLE_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function ensureWritePermission(handle) {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({ mode: "readwrite" });
  if (current === "granted") return true;
  const requested = await handle.requestPermission({ mode: "readwrite" });
  return requested === "granted";
}

async function writeToHandle(handle) {
  const writable = await handle.createWritable();
  await writable.write(await getExportJson());
  await writable.close();
}

function saveExportInfo(name) {
  localStorage.setItem(
    EXPORT_INFO_KEY,
    JSON.stringify({ name, exportedAt: new Date().toISOString() })
  );
}

function getExportInfo() {
  try {
    const raw = localStorage.getItem(EXPORT_INFO_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function confirmReplace(fileName) {
  return confirm(
    `Un fichier « ${fileName} » existe déjà.\n\nVoulez-vous le remplacer avec les données actuelles de l'annuaire ?`
  );
}

async function downloadFallback(fileName) {
  const blob = new Blob([await getExportJson()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  saveExportInfo(fileName);
}

async function exportAnnuaire() {
  const supportsFilePicker = "showSaveFilePicker" in window;

  if (supportsFilePicker) {
    const existingHandle = await getStoredFileHandle();

    if (existingHandle) {
      const hasPermission = await ensureWritePermission(existingHandle);
      if (hasPermission) {
        if (confirmReplace(existingHandle.name)) {
          try {
            await writeToHandle(existingHandle);
            saveExportInfo(existingHandle.name);
            alert(`Fichier « ${existingHandle.name} » mis à jour avec succès.`);
            return;
          } catch {
            // Handle invalide ou révoqué — on propose un nouvel emplacement
          }
        } else {
          return;
        }
      }
    }

    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: EXPORT_FILENAME,
        types: [
          {
            description: "Fichier JSON Annuaire",
            accept: { "application/json": [".json"] },
          },
        ],
      });

      await writeToHandle(handle);
      await storeFileHandle(handle);
      saveExportInfo(handle.name);
      alert(`Fichier « ${handle.name} » enregistré avec succès.`);
    } catch (err) {
      if (err.name !== "AbortError") {
        alert("Impossible d'enregistrer le fichier. Réessayez.");
      }
    }
    return;
  }

  const previousExport = getExportInfo();
  const fileName = previousExport?.name || EXPORT_FILENAME;

  if (previousExport && !confirmReplace(fileName)) {
    return;
  }

  await downloadFallback(fileName);
}
