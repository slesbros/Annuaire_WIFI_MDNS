const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const loginError = document.getElementById("login-error");
const registerError = document.getElementById("register-error");
const authTabs = document.getElementById("auth-tabs");
const tabs = document.querySelectorAll(".auth-tab");
const passwordToggles = document.querySelectorAll(".password-toggle");

function showError(el, message) {
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.textContent = message;
  el.hidden = false;
}

function setTab(tabName) {
  authTabs.dataset.active = tabName;
  tabs.forEach((tab) => {
    const isActive = tab.dataset.tab === tabName;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  loginForm.hidden = tabName !== "login";
  registerForm.hidden = tabName !== "register";
  showError(loginError, "");
  showError(registerError, "");
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => setTab(tab.dataset.tab));
});

passwordToggles.forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    btn.classList.toggle("is-visible", !showing);
    btn.setAttribute(
      "aria-label",
      showing ? "Afficher le mot de passe" : "Masquer le mot de passe"
    );
  });
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError(loginError, "");

  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await login(username, password);
    window.location.href = "index.html";
  } catch (err) {
    showError(loginError, err.message);
  }
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError(registerError, "");

  const displayName = document.getElementById("register-display-name").value.trim();
  const username = document.getElementById("register-username").value.trim();
  const password = document.getElementById("register-password").value;

  try {
    await register(username, password, displayName);
    window.location.href = "index.html";
  } catch (err) {
    showError(registerError, err.message);
  }
});

(async () => {
  const user = await getCurrentUser();
  if (user) {
    window.location.href = "index.html";
  }
})();
