const params = new URLSearchParams(window.location.search);
const personId = params.get("id");

const pageTitle = document.getElementById("page-title");
const headerActions = document.getElementById("header-actions");
const viewPanel = document.getElementById("view-panel");
const editPanel = document.getElementById("edit-panel");
const notFound = document.getElementById("not-found");
const profileAvatar = document.getElementById("profile-avatar");
const detailList = document.getElementById("detail-list");
const form = document.getElementById("person-form");
const btnEdit = document.getElementById("btn-edit");
const btnDelete = document.getElementById("btn-delete");
const btnCancelEdit = document.getElementById("btn-cancel-edit");
const userLabel = document.getElementById("user-label");
const btnLogout = document.getElementById("btn-logout");

let currentPerson = null;

function initials(person) {
  const p = (person.prenom || "").charAt(0);
  const n = (person.nom || "").charAt(0);
  return (p + n).toUpperCase() || "?";
}

function renderDetailRow(label, value, href) {
  if (!value) return "";
  const content = href
    ? `<a href="${href}" class="detail-link">${escapeHtml(value)}</a>`
    : escapeHtml(value);
  return `
    <div class="detail-row">
      <dt>${escapeHtml(label)}</dt>
      <dd>${content}</dd>
    </div>
  `;
}

function showView(person) {
  currentPerson = person;
  const name = fullName(person);

  document.title = `${name} — Annuaire`;
  pageTitle.textContent = name;
  profileAvatar.textContent = initials(person);

  const rows = [
    renderDetailRow("Email", person.email, person.email ? `mailto:${person.email}` : null),
    renderDetailRow("Téléphone", person.telephone, person.telephone ? `tel:${person.telephone.replace(/\s/g, "")}` : null),
    renderDetailRow("Adresse", person.adresse),
    renderDetailRow("Notes", person.notes),
  ];

  const created = formatDate(person.createdAt);
  if (created) {
    rows.push(renderDetailRow("Ajouté le", created));
  }

  detailList.innerHTML = rows.filter(Boolean).join("");

  viewPanel.hidden = false;
  editPanel.hidden = true;
  notFound.hidden = true;
  headerActions.hidden = false;
}

function showEdit(person) {
  document.getElementById("prenom").value = person.prenom;
  document.getElementById("nom").value = person.nom;
  document.getElementById("email").value = person.email || "";
  document.getElementById("telephone").value = person.telephone || "";
  document.getElementById("adresse").value = person.adresse || "";
  document.getElementById("notes").value = person.notes || "";

  viewPanel.hidden = true;
  editPanel.hidden = false;
}

function showNotFound() {
  document.title = "Contact introuvable — Annuaire";
  pageTitle.textContent = "Contact introuvable";
  viewPanel.hidden = true;
  editPanel.hidden = true;
  notFound.hidden = false;
  headerActions.hidden = true;
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  userLabel.textContent = user.displayName || user.username;

  if (!personId) {
    showNotFound();
    return;
  }

  const person = await getPersonById(personId);
  if (!person) {
    showNotFound();
    return;
  }

  showView(person);

  if (params.get("edit") === "1") {
    showEdit(person);
  }
}

btnEdit.addEventListener("click", () => {
  if (currentPerson) showEdit(currentPerson);
});

btnCancelEdit.addEventListener("click", () => {
  if (currentPerson) showView(currentPerson);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentPerson) return;

  try {
    const updated = await updatePerson(currentPerson.id, {
      prenom: document.getElementById("prenom").value.trim(),
      nom: document.getElementById("nom").value.trim(),
      email: document.getElementById("email").value.trim(),
      telephone: document.getElementById("telephone").value.trim(),
      adresse: document.getElementById("adresse").value.trim(),
      notes: document.getElementById("notes").value.trim(),
    });
    showView(updated);
  } catch (err) {
    alert(err.message || "Impossible d'enregistrer le contact.");
  }
});

btnDelete.addEventListener("click", async () => {
  if (!currentPerson) return;
  if (!confirm(`Supprimer ${fullName(currentPerson)} ?`)) return;

  try {
    await deletePerson(currentPerson.id);
    window.location.href = "index.html";
  } catch (err) {
    alert(err.message || "Impossible de supprimer le contact.");
  }
});

btnLogout.addEventListener("click", async () => {
  await logout();
  window.location.href = "login.html";
});

init();
