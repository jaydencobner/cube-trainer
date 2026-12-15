"use strict";

const trainerId = params.get("trainer");
const method = methods.find(item => item.trainers.some(t => t.id === trainerId));
if (!method) location.replace("index.html");
else {
  const trainer = method.trainers.find(t => t.id === trainerId);
  document.title = trainer.title + " | " + method.title + " | Cube Trainer";
  const back = byId("home");
  back.href = "method.html?method=" + method.id;
  back.textContent = "← " + method.title;
  back.hidden = false;
  initialiseTrainer(trainer);
}

