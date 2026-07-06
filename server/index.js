const express = require("express");
const session = require("express-session");
const path = require("path");
const os = require("os");
const {
  createUser,
  getUserById,
  getUserByUsername,
  verifyPassword,
  requireAuth,
  attachUser,
} = require("./auth");
const contacts = require("./contacts");
const { startMdnsResponder } = require("./mdns");

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "annuaire-local-change-me-in-production";

app.use(express.json({ limit: "2mb" }));
app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
);
app.use(attachUser);

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    createdAt: user.createdAt,
  };
}

app.post("/api/auth/register", (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const displayName = String(req.body.displayName || "").trim();

  if (username.length < 3) {
    return res
      .status(400)
      .json({ error: "Le nom d'utilisateur doit contenir au moins 3 caractères." });
  }

  if (password.length < 6) {
    return res
      .status(400)
      .json({ error: "Le mot de passe doit contenir au moins 6 caractères." });
  }

  if (getUserByUsername(username)) {
    return res.status(409).json({ error: "Ce nom d'utilisateur est déjà pris." });
  }

  const user = createUser({ username, password, displayName });
  req.session.userId = user.id;

  res.status(201).json({ user: publicUser(user) });
});

app.post("/api/auth/login", (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  const user = getUserByUsername(username);
  if (!user || !verifyPassword(user, password)) {
    return res
      .status(401)
      .json({ error: "Identifiants incorrects." });
  }

  req.session.userId = user.id;
  res.json({ user: publicUser(getUserById(user.id)) });
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

app.get("/api/auth/me", (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: "Non authentifié" });
  }
  res.json({ user: publicUser(req.user) });
});

app.get("/api/contacts", requireAuth, (req, res) => {
  res.json(contacts.listContacts(req.session.userId));
});

app.get("/api/contacts/:id", requireAuth, (req, res) => {
  const contact = contacts.getContact(req.session.userId, req.params.id);
  if (!contact) {
    return res.status(404).json({ error: "Contact introuvable" });
  }
  res.json(contact);
});

app.post("/api/contacts", requireAuth, (req, res) => {
  const { prenom, nom } = req.body;
  if (!prenom?.trim() || !nom?.trim()) {
    return res
      .status(400)
      .json({ error: "Le prénom et le nom sont obligatoires." });
  }

  const contact = contacts.createContact(req.session.userId, req.body);
  res.status(201).json(contact);
});

app.put("/api/contacts/:id", requireAuth, (req, res) => {
  const { prenom, nom } = req.body;
  if (!prenom?.trim() || !nom?.trim()) {
    return res
      .status(400)
      .json({ error: "Le prénom et le nom sont obligatoires." });
  }

  const contact = contacts.updateContact(
    req.session.userId,
    req.params.id,
    req.body
  );

  if (!contact) {
    return res.status(404).json({ error: "Contact introuvable" });
  }

  res.json(contact);
});

app.delete("/api/contacts/:id", requireAuth, (req, res) => {
  const deleted = contacts.deleteContact(req.session.userId, req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: "Contact introuvable" });
  }
  res.json({ ok: true });
});

app.put("/api/contacts", requireAuth, (req, res) => {
  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: "Format invalide." });
  }

  for (const item of req.body) {
    if (!item.prenom?.trim() || !item.nom?.trim()) {
      return res
        .status(400)
        .json({ error: "Chaque contact doit avoir un prénom et un nom." });
    }
  }

  const updated = contacts.replaceAllContacts(req.session.userId, req.body);
  res.json(updated);
});

const staticRoot = path.join(__dirname, "..");
app.use(express.static(staticRoot));

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Route introuvable" });
  }
  res.sendFile(path.join(staticRoot, "index.html"));
});

// Gestionnaire d'erreurs global : ne jamais renvoyer une stack trace brute
// au navigateur, toujours une réponse JSON propre côté API.
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  res.status(status).json({
    error:
      status === 500
        ? "Une erreur interne est survenue. Réessayez."
        : err.message || "Erreur",
  });
});

function localAddresses() {
  const nets = os.networkInterfaces();
  const addresses = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        addresses.push({ interface: name, address: net.address });
      }
    }
  }

  return addresses;
}

const MDNS_NAME = process.env.MDNS_NAME || "annuaire";

app.listen(PORT, HOST, () => {
  console.log(`Annuaire disponible sur http://localhost:${PORT}`);
  for (const { interface: iface, address } of localAddresses()) {
    console.log(`  → réseau local (${iface}): http://${address}:${PORT}`);
  }
  try {
    startMdnsResponder(MDNS_NAME);
    console.log(`  → via Bonjour: http://${MDNS_NAME}.local:${PORT}`);
  } catch (err) {
    console.error("Impossible de démarrer l'annonce Bonjour:", err.message);
  }
});
