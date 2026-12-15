"use strict";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const trainerId = params.get("trainer");
const method = methods.find(item => trainerId
  ? item.trainers.some(t => t.id === trainerId)
  : item.id === params.get("method"));

function link(parent, href, label) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.textContent = label;
  byId(parent).append(anchor);
  return anchor;
}

if (!method) {
  byId("menu").hidden = false;
  for (const item of methods) {
    link("methods", "?method=" + item.id, item.title);
  }
} else if (!trainerId) {
  byId("home").hidden = byId("collection").hidden = false;
  document.title = method.title + " | Cube Trainer";
  byId("collection-title").textContent = method.title + " trainers";
  for (const trainer of method.trainers) {
    const card = link("trainers", "?trainer=" + trainer.id, "");
    card.className = "card drill";
    const code = document.createElement("strong");
    code.textContent = trainer.id.toUpperCase();
    const title = document.createElement("h2");
    title.textContent = trainer.title;
    const summary = document.createElement("p");
    summary.textContent = trainer.summary;
    card.append(code, title, summary);
  }
} else {
  const trainer = method.trainers.find(t => t.id === trainerId);
  document.title = trainer.title + " | " + method.title + " | Cube Trainer";
  const back = byId("home");
  back.href = "?method=" + method.id;
  back.textContent = "← " + method.title;
  back.hidden = false;
  initialiseTrainer(trainer);
}

if (location.protocol === "http:" || location.protocol === "https:") {
  byId("account-link").hidden = false;
}
