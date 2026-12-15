"use strict";

const method = methods.find(item => item.id === params.get("method"));
if (!method) location.replace("index.html");
else {
  byId("home").hidden = byId("collection").hidden = false;
  document.title = method.title + " | Cube Trainer";
  byId("collection-title").textContent = method.title + " trainers";
  for (const trainer of method.trainers) {
    const card = link("trainers", "trainer.html?trainer=" + trainer.id, "");
    card.className = "card drill";
    const code = document.createElement("strong");
    code.textContent = trainer.id.toUpperCase();
    const title = document.createElement("h2");
    title.textContent = trainer.title;
    const summary = document.createElement("p");
    summary.textContent = trainer.summary;
    card.append(code, title, summary);
  }
}
