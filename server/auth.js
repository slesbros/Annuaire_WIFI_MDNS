const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("./db");

const SALT_ROUNDS = 10;

function createUser({ username, password, displayName }) {
  const id = crypto.randomUUID();
  const passwordHash = bcrypt.hashSync(password, SALT_ROUNDS);
  const name = displayName?.trim() || username.trim();

  db.prepare(
    `INSERT INTO users (id, username, password_hash, display_name)
     VALUES (?, ?, ?, ?)`
  ).run(id, username.trim(), passwordHash, name);

  return getUserById(id);
}

function getUserById(id) {
  const row = db
    .prepare(
      `SELECT id, username, display_name AS displayName, created_at AS createdAt
       FROM users WHERE id = ?`
    )
    .get(id);
  return row || null;
}

function getUserByUsername(username) {
  return db
    .prepare(`SELECT * FROM users WHERE username = ? COLLATE NOCASE`)
    .get(username.trim());
}

function verifyPassword(user, password) {
  return bcrypt.compareSync(password, user.password_hash);
}

function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Non authentifié" });
  }
  next();
}

function attachUser(req, res, next) {
  if (req.session?.userId) {
    req.user = getUserById(req.session.userId);
  }
  next();
}

module.exports = {
  createUser,
  getUserById,
  getUserByUsername,
  verifyPassword,
  requireAuth,
  attachUser,
};
