"use strict";

const el = id => document.getElementById(id);
let active;

async function request(action, body) {
  const res = await fetch("/api/v1/account/" + action, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : {});
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Start the Node server with npm start and open its local address.");
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}

async function select(action, body) {
  el("message").textContent = "";
  document.querySelector("section").inert = true;
  try {
    await request(action, body);
    location.replace("index.html");
  } catch (error) {
    el("message").textContent = error.message;
  } finally {
    document.querySelector("section").inert = false;
  }
}

async function load() {
  try {
    const { profiles, user } = await request("profiles");
    active = user;
    el("current").textContent = user ? "Training as " + user.username : "Choose a profile or create one to save your results.";
    el("home").textContent = user ? "Continue training" : "Continue as guest";
    el("guest").hidden = el("delete").hidden = !user;
    el("create").hidden = false;
    el("profiles").replaceChildren();
    for (const username of profiles) {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = username;
      button.setAttribute("aria-pressed", username === user?.username);
      button.onclick = () => select("login", { username });
      el("profiles").append(button);
    }
  } catch (error) { el("current").textContent = error.message; }
}

el("create").onsubmit = event => {
  event.preventDefault();
  select("create", { username: el("create").elements.username.value });
};
el("guest").onclick = () => select("logout", {});
el("delete").onclick = () => {
  const username = prompt("Delete " + active.username + " and all their training history permanently? Type the exact username to confirm.");
  if (username !== null) select("delete", { username, id: active.id });
};
window.addEventListener("pageshow", load);
