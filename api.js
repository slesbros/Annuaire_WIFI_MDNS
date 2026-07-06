async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { error: text };
    }
  }

  if (!response.ok) {
    const error = new Error(payload?.error || "Erreur réseau");
    error.status = response.status;
    throw error;
  }

  return payload;
}

async function getCurrentUser() {
  try {
    const data = await apiRequest("/api/auth/me");
    return data.user;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

async function login(username, password) {
  const data = await apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  return data.user;
}

async function register(username, password, displayName) {
  const data = await apiRequest("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password, displayName }),
  });
  return data.user;
}

async function logout() {
  await apiRequest("/api/auth/logout", { method: "POST" });
}

async function loadPersonnes() {
  return apiRequest("/api/contacts");
}

async function getPersonById(id) {
  try {
    return await apiRequest(`/api/contacts/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

async function savePersonnes(personnes) {
  return apiRequest("/api/contacts", {
    method: "PUT",
    body: JSON.stringify(personnes),
  });
}

async function createPerson(data) {
  return apiRequest("/api/contacts", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

async function updatePerson(id, data) {
  return apiRequest(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

async function deletePerson(id) {
  await apiRequest(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = "login.html";
    return null;
  }
  return user;
}
