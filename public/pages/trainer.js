"use strict";

const trainerId = params.get("trainer");
const method = methods.find(item => item.trainers.some(t => t.id === trainerId));
if (!method) location.replace("index.html");
else {
  const trainer = method.trainers.find(t => t.id === trainerId);
  document.title = trainer.title + " | " + method.title + " | Cube Trainer";
  const back = byId("home");
  back.href = "index.html?method=" + method.id;
  back.textContent = "← " + method.title;
  back.hidden = false;
  const drill = subsetTrainer(trainer, params.get("group"));
  if (drill.groups) {
    const nav = byId("subset");
    nav.hidden = false;
    nav.setAttribute("aria-label", drill.groupLabel);
    for (const group of drill.groups) {
      const link = document.createElement("a");
      link.href = "trainer.html?trainer=" + trainerId + "&group=" + encodeURIComponent(group);
      link.textContent = group === "Solved" ? "Corners solved" : group;
      if (group === drill.group) link.setAttribute("aria-current","page");
      nav.append(link);
    }
  }
  initialiseTrainer(drill);
}

