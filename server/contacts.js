const crypto = require("crypto");
const db = require("./db");

function rowToContact(row) {
  return {
    id: row.id,
    prenom: row.prenom,
    nom: row.nom,
    email: row.email,
    telephone: row.telephone,
    adresse: row.adresse,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

function listContacts(userId) {
  const rows = db
    .prepare(
      `SELECT * FROM contacts
       WHERE user_id = ?
       ORDER BY nom COLLATE NOCASE, prenom COLLATE NOCASE`
    )
    .all(userId);
  return rows.map(rowToContact);
}

function getContact(userId, contactId) {
  const row = db
    .prepare(`SELECT * FROM contacts WHERE id = ? AND user_id = ?`)
    .get(contactId, userId);
  return row ? rowToContact(row) : null;
}

function createContact(userId, data) {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO contacts
      (id, user_id, prenom, nom, email, telephone, adresse, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    data.prenom.trim(),
    data.nom.trim(),
    data.email?.trim() || "",
    data.telephone?.trim() || "",
    data.adresse?.trim() || "",
    data.notes?.trim() || "",
    createdAt
  );

  return getContact(userId, id);
}

function updateContact(userId, contactId, data) {
  const existing = getContact(userId, contactId);
  if (!existing) return null;

  db.prepare(
    `UPDATE contacts
     SET prenom = ?, nom = ?, email = ?, telephone = ?, adresse = ?, notes = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    data.prenom.trim(),
    data.nom.trim(),
    data.email?.trim() || "",
    data.telephone?.trim() || "",
    data.adresse?.trim() || "",
    data.notes?.trim() || "",
    contactId,
    userId
  );

  return getContact(userId, contactId);
}

function deleteContact(userId, contactId) {
  const result = db
    .prepare(`DELETE FROM contacts WHERE id = ? AND user_id = ?`)
    .run(contactId, userId);
  return result.changes > 0;
}

function replaceAllContacts(userId, contacts) {
  const idExists = db.prepare(`SELECT 1 FROM contacts WHERE id = ?`);

  const replace = db.transaction((items) => {
    db.prepare(`DELETE FROM contacts WHERE user_id = ?`).run(userId);

    const insert = db.prepare(
      `INSERT INTO contacts
        (id, user_id, prenom, nom, email, telephone, adresse, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const usedIds = new Set();

    for (const item of items) {
      let id = item.id;
      // Régénère l'id s'il est absent, déjà utilisé dans ce même lot,
      // ou déjà présent en base (ex: appartenant à un autre utilisateur).
      if (!id || usedIds.has(id) || idExists.get(id)) {
        id = crypto.randomUUID();
      }
      usedIds.add(id);

      insert.run(
        id,
        userId,
        item.prenom.trim(),
        item.nom.trim(),
        item.email?.trim() || "",
        item.telephone?.trim() || "",
        item.adresse?.trim() || "",
        item.notes?.trim() || "",
        item.createdAt || new Date().toISOString()
      );
    }
  });

  replace(contacts);
  return listContacts(userId);
}

module.exports = {
  listContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
  replaceAllContacts,
};
