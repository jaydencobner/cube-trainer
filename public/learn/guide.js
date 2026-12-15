"use strict";

function setupGuide(trainer) {
  const guide = byId("learn");
  const lesson = lessons[trainer.id];
  if (!lesson) { guide.hidden = true; return; }
  byId("learn-title").textContent = "Learn " + trainer.id.toUpperCase() + " recognition";
  byId("lesson-lead").textContent = lesson.lead;
  byId("lesson-cue").textContent = lesson.cue;
  if (trainer.id === "cp") {
    guide.addEventListener("toggle", () => {
      if (guide.open && !byId("cp-flow")) createPermutationFlow(guide, trainer);
    });
    return;
  }
  if (trainer.id === "co") {
    guide.addEventListener("toggle", () => {
      if (guide.open && !byId("co-flow")) createCornerFlow(guide, trainer);
    });
    return;
  }
  for (const [name, pattern, note] of lesson.rows) {
    const row = document.createElement("div");
    const label = document.createElement("b");
    label.textContent = name;
    const text = document.createElement("span");
    text.textContent = pattern;
    if (note) {
      const detail = document.createElement("small");
      detail.textContent = note;
      text.append(detail);
    }
    row.append(label,text);
    byId("rules").append(row);
  }
  // Keep the worked example independent of live questions and timing.
  guide.addEventListener("toggle", () => {
    if (!guide.open || byId("example-cube").firstChild) return;
    const pair = trainer.format === "pair-v1";
    const paintPair = pair && createPair(trainer, byId("example-cube"));
    const tops = trainer.axes?.map(axis => axis[0]) ?? cubePalette.colours.map(c => c.name);
    let svg, paths;
    if (!pair) {
      svg = byId("svg1").cloneNode(true);
      paths = Array.from({length:15}, (_,i) => svg.querySelector("#path" + (3513+i)));
      for (const node of svg.querySelectorAll("[id]")) node.removeAttribute("id");
      svg.removeAttribute("id");
      svg.removeAttribute("aria-labelledby");
      svg.removeAttribute("aria-describedby");
      byId("example-cube").append(svg);
      const positions = {
        ep: ["", "FU", "FUR", "", "RU", "RUF"],
      };
      const labels = positions[trainer.id];
      if (labels) {
        // Place labels only on the worked example, centred on each side sticker.
        labels.forEach((name, i) => {
          if (!name) return;
          const text = document.createElementNS(svg.namespaceURI, "text");
          const column = i % 3;
          const x = 11.18 + column * 21.65;
          text.setAttribute("x", i < 3 ? x : 130.6 - x);
          text.setAttribute("y", 58 + column * 12.5);
          text.textContent = name;
          svg.append(text);
        });
      }
    }
    let item = trainer.cases[0], index = 0;
    const buttons = trainer.cases.map(entry => {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = entry.name;
      button.onclick = () => { item = entry; index = 0; draw(); };
      byId("examples").append(button);
      return button;
    });
    function draw() {
      const view = item.views[index % item.views.length];
      const top = tops[Math.floor(index / item.views.length) % tops.length];
      if (pair) paintPair(view, { name: top });
      else stickerColours(trainer,view,top).forEach((paint,i) => paths[i].style.fill = paint?.fill ?? "#565e71");
      buttons.forEach((button,i) => button.setAttribute("aria-pressed", item === trainer.cases[i]));
      const reason = recognise(trainer.id, view, top)[1];
      byId("explanation").textContent = item.name + " · " + reason;
      if (svg) svg.setAttribute("aria-label", top + " top. " + reason);
    }
    byId("variation").onclick = () => { index++; draw(); };
    draw();
  });
}
