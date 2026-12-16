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
    el("nicknames").hidden = !user;
    if (user) renderNicknames();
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

const nicknameTrainers = methods.flatMap(m => m.trainers).filter(t => t.id !== "bhd");
const picker = el("nickname-trainer");
const nicknameForm = el("nickname-form");
const query = new URLSearchParams(location.search);
if (query.get("trainer") === "ep") {
  query.set("trainer","pll");
  query.set("group","Solved");
}
const requested = query.get("trainer");
for (const t of nicknameTrainers) picker.add(new Option(t.id.toUpperCase() + " · " + t.title,t.id));
if (nicknameTrainers.some(t => t.id === requested)) picker.value = requested;
if (location.hash === "#nicknames") el("nicknames").open = true;

const zbGroup = el("zb-group");
zbGroup.onchange = renderNicknames;

const corner = el("bh-corner"), edge = el("bh-edge");
bhCorners.forEach((name,i) => corner.add(new Option(name,i)));
bhEdges.forEach((name,i) => edge.add(new Option(name,i)));
if (requested === "bh") {
  const group = query.get("group");
  corner.selectedIndex = group === "Twisted" ? 1 : Math.max(0,bhCorners.indexOf(group));
  edge.selectedIndex = Math.max(0,bhEdges.findIndex((_,i) => String(i) === query.get("edges")));
}
corner.onchange = edge.onchange = renderNicknames;

function renderNicknames() {
  const trainer = nicknameTrainers.find(t => t.id === picker.value);
  const fields = el("nickname-fields");
  fields.replaceChildren();
  el("nickname-status").textContent = "";
  const zb = ["zbll","ollcp","1lll"].includes(trainer.id);
  if (zb && zbGroup.dataset.trainer !== trainer.id) {
    zbGroup.dataset.trainer = trainer.id;
    el("subset-label").textContent = trainer.groupLabel;
    zbGroup.replaceChildren();
    for (const name of trainer.groups) zbGroup.add(new Option(name,name));
    if (requested === trainer.id && trainer.groups.includes(query.get("group"))) zbGroup.value = query.get("group");
  }
  el("zb-group-label").hidden = !zb;
  const bh = trainer.id === "bh";
  el("bh-options").hidden = !bh;
  const group = bh ? bhCorners[corner.selectedIndex] : zb ? zbGroup.value : requested === trainer.id && query.get("group");
  fields.scrollTop = 0;
  for (const item of trainer.cases) {
    if (zb && item.group !== group) continue;
    const card = document.createElement("div");
    card.className = "nickname-card";
    const label = document.createElement("label");
    const input = document.createElement("input");
    const preview = bh ? {...item, views:item.views.filter(v =>
      (v[4] ?? 0) === corner.selectedIndex && (v[5] ?? 0) === edge.selectedIndex)} : item;
    input.name = bh ? bhKey(item.id,preview.views[0]) : item.id;
    input.maxLength = 40;
    input.autocomplete = "off";
    input.placeholder = (bh && input.name !== item.id && active.nicknames?.bh?.[item.id]) || "Nickname";
    if (item.zbId) input.placeholder = active.nicknames?.zbll?.[item.zbId] || "Nickname";
    input.value = active.nicknames?.[trainer.id]?.[input.name] ?? "";
    label.append(item.name,input);
    card.append(casePreview(trainer,preview,group),label);
    fields.append(card);
  }
  if (group && trainer.id === "coll") {
    const index = trainer.cases.findIndex(item => item.group === group);
    if (index >= 0) fields.scrollTop = fields.children[index].offsetTop - fields.children[0].offsetTop;
  }
  el("nickname-back").href = "trainer.html?trainer=" + trainer.id + (group ? "&group=" + encodeURIComponent(group) : "") + (bh ? "&edges=" + edge.value : "");
  el("nickname-back").textContent = "Practise " + trainer.id.toUpperCase() + " →";
}
picker.onchange = renderNicknames;
el("nickname-fields").oninput = () => { el("nickname-status").textContent = ""; };
nicknameForm.onsubmit = async event => {
  event.preventDefault();
  const status = el("nickname-status");
  const names = Object.fromEntries(new FormData(nicknameForm));
  const owner = active;
  nicknameForm.inert = true;
  try {
    const result = await request("nicknames", {id:owner.id, trainer:picker.value, group:["zbll","ollcp","1lll"].includes(picker.value) ? zbGroup.value : undefined, names});
    if (active !== owner) return;
    owner.nicknames = result.nicknames;
    for (const field of el("nickname-fields").querySelectorAll("input"))
      field.value = owner.nicknames[picker.value][field.name] ?? "";
    status.textContent = "Saved for " + owner.username + ".";
  } catch (error) { status.textContent = error.message; }
  finally { nicknameForm.inert = false; }
};
