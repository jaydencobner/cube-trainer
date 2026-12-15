"use strict";

function casePreview(trainer, item, preferredGroup) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "case-preview";
  const diagram = document.createElement("span");
  const caption = document.createElement("small");
  button.append(diagram, caption);
  const pair = trainer.format === "pair-v1";
  const paint = pair ? createPair(trainer, diagram) : createCube(trainer, diagram);
  const twists = ["Upright", "Front twist", "Right twist"];
  function group(view) {
    if (trainer.id === "bh") return twists[view[4] ?? 0];
    if (trainer.id === "pll") return view[4];
    return item.group ?? "";
  }
  // Show every orientation before repeating it in the next colour scheme.
  const views = ["bh","ep","pll"].includes(trainer.id)
    ? [0,1,2,3].flatMap(i => item.views.filter((_,j) => j % 4 === i))
    : item.views;
  let index = views.findIndex(view => group(view) === preferredGroup);
  if (index < 0) index = trainer.id === "bh" && preferredGroup === "Twisted" ? 1 : 0;

  function draw() {
    const view = views[index];
    paint(view, {name:"Yellow"});
    const context = group(view);
    caption.textContent = [context, views.length > 1 ? "Next view ↻" : ""].filter(Boolean).join("\n");
    button.setAttribute("aria-label", [item.name, context, views.length > 1 ? "Next view" : "Preview"].filter(Boolean).join(", "));
  }
  button.disabled = views.length === 1;
  button.onclick = () => { index = (index + 1) % views.length; draw(); };
  draw();
  return button;
}
