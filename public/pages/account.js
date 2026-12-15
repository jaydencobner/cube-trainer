"use strict";

const el = id => document.getElementById(id);
const form = el("form");
const link = new URLSearchParams(location.hash.slice(1));
let secret = link.get("verify") || link.get("reset");
if (location.hash) history.replaceState(null, "", location.pathname);
let user;
let mode;

const screens = {
  login: ["Sign in", "Use your Cube Trainer account or continue as a guest.", ["email","password"], "Sign in"],
  register: ["Create account", "Verify your email first. You’ll choose your name and password after opening the link.", ["email"], "Send verification link"],
  forgot: ["Forgot password", "Request a link to choose a new password.", ["email"], "Send reset link"],
  verify: ["Finish registration", "Choose a display name and a password of at least 15 characters.", ["name","password","confirm"], "Create account"],
  reset: ["Reset password", "Use at least 15 characters. This signs you out on all devices.", ["password","confirm"], "Save password"],
  logout: ["Your account", "", [], "Sign out"],
  delete: ["Delete account", "This permanently deletes your account and all its training history. Enter your password to confirm.", ["password"], "Permanently delete account"],
};

async function request(action, body) {
  const response = await fetch("/api/v1/account/" + action, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : {});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function message(text, error = false) {
  el("message").hidden = !text;
  el("message").textContent = text;
  el("message").className = error ? "problem" : "";
}

function render(next) {
  mode = next;
  const [title, description, fields, button] = screens[mode];
  el("title").textContent = title;
  el("description").textContent = next === "logout" ? user.display_name + " · " + user.email : description;
  el("submit").textContent = button;
  el("submit").className = mode === "delete" ? "primary danger" : "primary";
  message("");
  form.reset();
  form.hidden = false;
  for (const input of form.querySelectorAll("input")) {
    input.disabled = input.parentElement.hidden = !fields.includes(input.name);
  }
  form.elements.password.autocomplete = fields.includes("confirm") ? "new-password" : "current-password";
  el("actions").replaceChildren();
  function action(text, target) {
    const button = document.createElement("button");
    button.textContent = text;
    button.onclick = () => render(target);
    el("actions").append(button);
  }
  if (mode === "login") {
    action("Create account", "register");
    action("Forgot password?", "forgot");
  } else if (mode === "logout") action("Delete account", "delete");
  else if (mode === "delete") action("Cancel", "logout");
  else action("Back to sign in", "login");
  const home = document.createElement("a");
  home.href = "index.html";
  home.textContent = user ? "Train" : "Continue as guest";
  el("actions").append(home);
}

form.onsubmit = async event => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(form));
  if ("confirm" in body && body.password !== body.confirm) return message("Passwords do not match.", true);
  delete body.confirm;
  if (mode === "verify" || mode === "reset") body.token = secret;
  el("submit").disabled = true;
  el("actions").inert = true;
  try {
    const data = await request(mode, body);
    if (data.sent) {
      message("If eligible, a link is available for 30 minutes. Check your inbox or the local server terminal. Wait 45 seconds before requesting another.");
    } else if (data.ok) {
      secret = null;
      render("login");
      message("Password saved. You can now sign in.");
    } else {
      user = data.user;
      render(user ? "logout" : "login");
    }
  } catch (error) {
    message(error.message, true);
  } finally {
    el("submit").disabled = false;
    el("actions").inert = false;
  }
};

if (secret) render(link.has("verify") ? "verify" : "reset");
else request("me").then(data => {
  user = data.user;
  render(user ? "logout" : "login");
}).catch(error => message(error.message, true));
window.addEventListener("hashchange", () => location.reload());
