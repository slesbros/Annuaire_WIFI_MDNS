const form = document.getElementById("person-form");
const formTitle = document.getElementById("form-title");
const personIdInput = document.getElementById("person-id");
const prenomInput = document.getElementById("prenom");
const nomInput = document.getElementById("nom");
const emailInput = document.getElementById("email");
const telephoneInput = document.getElementById("telephone");
const adresseInput = document.getElementById("adresse");
const notesInput = document.getElementById("notes");
const btnSubmit = document.getElementById("btn-submit");
const btnCancel = document.getElementById("btn-cancel");
const searchInput = document.getElementById("search");
const resultsEl = document.getElementById("results");
const countEl = document.getElementById("count");
const btnExport = document.getElementById("btn-export");
const inputImport = document.getElementById("input-import");
const userLabel = document.getElementById("user-label");
const btnLogout = document.getElementById("btn-logout");

let currentUser = null;

function normalize(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function matchesSearch(person, query) {
  if (!query) return true;
  const haystack = [
    person.prenom,
    person.nom,
    person.email,
    person.telephone,
    person.adresse,
    person.notes,
  ]
    .map(normalize)
    .join(" ");
  return haystack.includes(normalize(query));
}

function renderResults(personnes, query) {
  const filtered = personnes.filter((p) => matchesSearch(p, query));
  countEl.textContent = String(filtered.length);

  if (filtered.length === 0) {
    resultsEl.innerHTML = query
      ? `<div class="empty-state"><p>Aucun résultat pour « ${escapeHtml(query)} »</p><p>Essayez un autre terme de recherche.</p></div>`
      : `<div class="empty-state"><p>Aucun contact enregistré</p><p>Ajoutez une personne avec le formulaire ci-dessus.</p></div>`;
    return;
  }

  const sorted = [...filtered].sort((a, b) =>
    fullName(a).localeCompare(fullName(b), "fr")
  );

  resultsEl.innerHTML = sorted
    .map(
      (person) => `
    <article class="card" data-id="${person.id}">
      <a href="person.html?id=${encodeURIComponent(person.id)}" class="card-link">
        <div class="card-body">
          <div class="card-name">${escapeHtml(fullName(person))}</div>
          <div class="card-meta">
            ${person.email ? `<span>${escapeHtml(person.email)}</span>` : ""}
            ${person.telephone ? `<span>${escapeHtml(person.telephone)}</span>` : ""}
            ${person.adresse ? `<span>${escapeHtml(person.adresse)}</span>` : ""}
          </div>
          ${person.notes ? `<div class="card-notes">${escapeHtml(person.notes)}</div>` : ""}
        </div>
      </a>
      <div class="card-actions">
        <button type="button" class="btn btn-edit" data-action="edit" data-id="${person.id}">Modifier</button>
        <button type="button" class="btn btn-danger" data-action="delete" data-id="${person.id}">Supprimer</button>
      </div>
    </article>
  `
    )
    .join("");
}

function resetForm() {
  form.reset();
  personIdInput.value = "";
  formTitle.textContent = "Ajouter une personne";
  btnSubmit.textContent = "Enregistrer";
  btnCancel.hidden = true;
}

function startEdit(person) {
  personIdInput.value = person.id;
  prenomInput.value = person.prenom;
  nomInput.value = person.nom;
  emailInput.value = person.email || "";
  telephoneInput.value = person.telephone || "";
  adresseInput.value = person.adresse || "";
  notesInput.value = person.notes || "";
  formTitle.textContent = "Modifier la personne";
  btnSubmit.textContent = "Mettre à jour";
  btnCancel.hidden = false;
  prenomInput.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function refresh() {
  const personnes = await loadPersonnes();
  renderResults(personnes, searchInput.value.trim());
}

async function maybeImportLegacyContacts() {
  const legacy = loadLegacyPersonnes();
  if (legacy.length === 0) return;

  const current = await loadPersonnes();
  if (current.length > 0) return;

  const message =
    `Des contacts (${legacy.length}) ont été trouvés dans ce navigateur.\n\n` +
    "Voulez-vous les importer dans votre compte ?";

  if (!confirm(message)) return;

  await savePersonnes(
    legacy.map((item) => ({
      id: item.id || crypto.randomUUID(),
      prenom: item.prenom,
      nom: item.nom,
      email: item.email || "",
      telephone: item.telephone || "",
      adresse: item.adresse || "",
      notes: item.notes || "",
      createdAt: item.createdAt || new Date().toISOString(),
    }))
  );

  clearLegacyPersonnes();
  alert(`${legacy.length} contact(s) importé(s) dans votre compte.`);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    prenom: prenomInput.value.trim(),
    nom: nomInput.value.trim(),
    email: emailInput.value.trim(),
    telephone: telephoneInput.value.trim(),
    adresse: adresseInput.value.trim(),
    notes: notesInput.value.trim(),
  };

  const editId = personIdInput.value;

  try {
    if (editId) {
      await updatePerson(editId, data);
    } else {
      await createPerson(data);
    }
    resetForm();
    await refresh();
  } catch (err) {
    alert(err.message || "Impossible d'enregistrer le contact.");
  }
});

btnCancel.addEventListener("click", resetForm);

searchInput.addEventListener("input", () => {
  refresh().catch(() => {});
});

resultsEl.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const id = btn.dataset.id;
  const personnes = await loadPersonnes();
  const person = personnes.find((p) => p.id === id);
  if (!person) return;

  if (btn.dataset.action === "edit") {
    startEdit(person);
  } else if (btn.dataset.action === "delete") {
    if (confirm(`Supprimer ${fullName(person)} ?`)) {
      try {
        await deletePerson(id);
        if (personIdInput.value === id) resetForm();
        await refresh();
      } catch (err) {
        alert(err.message || "Impossible de supprimer le contact.");
      }
    }
  }
});

btnExport.addEventListener("click", () => {
  exportAnnuaire().catch((err) => {
    alert(err.message || "Impossible d'exporter les contacts.");
  });
});

inputImport.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported)) throw new Error("Format invalide");

      const existing = await loadPersonnes();
      const merged = [...existing];

      for (const item of imported) {
        if (!item.prenom || !item.nom) continue;
        const match = merged.find(
          (p) =>
            p.prenom === item.prenom &&
            p.nom === item.nom &&
            p.email === (item.email || "")
        );
        if (match) {
          Object.assign(match, item, { id: match.id, createdAt: match.createdAt });
        } else {
          merged.push({
            id: item.id || crypto.randomUUID(),
            prenom: item.prenom,
            nom: item.nom,
            email: item.email || "",
            telephone: item.telephone || "",
            adresse: item.adresse || "",
            notes: item.notes || "",
            createdAt: item.createdAt || new Date().toISOString(),
          });
        }
      }

      await savePersonnes(merged);
      await refresh();
      alert(`${imported.length} contact(s) importé(s) avec succès.`);
    } catch (err) {
      alert(err.message || "Fichier JSON invalide. Vérifiez le format et réessayez.");
    }
    inputImport.value = "";
  };
  reader.readAsText(file);
});

btnLogout.addEventListener("click", async () => {
  await logout();
  window.location.href = "login.html";
});

(async () => {
  currentUser = await requireAuth();
  if (!currentUser) return;

  userLabel.textContent = currentUser.displayName || currentUser.username;
  await maybeImportLegacyContacts();
  await refresh();
})();
