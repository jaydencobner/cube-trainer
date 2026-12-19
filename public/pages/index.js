"use strict";

if (params.has("trainer")) {
  location.replace("trainer.html" + location.search);
} else {
  byId("menu").hidden = false;
  byId("stats-link").hidden = byId("history-link").hidden = byId("account-link").hidden;
  for (const method of methods) {
    const dropdown = document.createElement("details");
    dropdown.className = "methods card";
    dropdown.open = (params.get("method") === "4lll" ? "fundamentals" : params.get("method")) === method.id;
    const summary = document.createElement("summary");
    summary.textContent = method.title;
    dropdown.append(summary);
    for (const trainer of method.trainers) {
      const link = document.createElement("a");
      link.href = "trainer.html?trainer=" + trainer.id;
      link.textContent = trainer.id.toUpperCase() + " · " + trainer.title;
      dropdown.append(link);
    }
    if (method.id === "experimental") {
      const lab = document.createElement("a");
      lab.href = "recognition.html";
      lab.textContent = "Recognition lab · Study any last-layer subset";
      dropdown.append(lab);
    }
    byId("methods").append(dropdown);
  }
}
