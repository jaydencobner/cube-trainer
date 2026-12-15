"use strict";

function createPermutationFlow(guide, trainer) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("section");
  flow.id = "cp-flow";
  flow.innerHTML = `
    <div class="cp-pairs"></div>
    <div class="cp-key">
      <span><i class="green"></i><i class="red"></i><b>ADJ</b> Neighbouring colours</span>
      <span><i class="green"></i><i class="blue"></i><b>OPP</b> Opposite colours</span>
      <span><i class="green"></i><i class="green"></i><b>CORRECT</b> Same colour</span>
    </div>
    <p>Opposites are red/orange, blue/green and white/yellow. Any other two different colours are ADJ.</p>
    <p>If both pairs match, CP is solved. The drill skips this case.</p>
    <div class="counts" aria-label="Where is the ADJ pair?">
      <button class="secondary">Front</button>
      <button class="secondary">Right</button>
      <button class="secondary">Neither</button>
    </div>
    <section aria-live="polite">
      <h3></h3>
      <p id="cp-reason"></p>
      <div class="corner-cards"></div>
    </section>
    <button id="cp-next" class="secondary">Change colours</button>`;
  guide.append(flow);

  function diagram(parent, label, view, highlighted) {
    const svg = byId("svg1").cloneNode(true);
    const paints = stickerColours(trainer, view, "Yellow");
    for (let i=0; i<15; i++) {
      const path = svg.querySelector("#path" + (3513+i));
      path.style.fill = highlighted
        ? (i < 9 ? "#ffdf39" : highlighted.includes(i) ? "#ff32da" : "#666b78")
        : paints[i]?.fill ?? "#565e71";
    }
    for (const node of svg.querySelectorAll("[id]")) node.removeAttribute("id");
    for (const attr of ["id","aria-labelledby","aria-describedby"]) svg.removeAttribute(attr);
    svg.setAttribute("aria-label", label);
    const card = document.createElement("div");
    const caption = document.createElement("strong");
    caption.textContent = label;
    card.append(svg, caption);
    parent.append(card);
    return card;
  }

  const pairs = flow.querySelector(".cp-pairs");
  diagram(pairs,"Front pair",[],[9,11]);
  diagram(pairs,"Right pair",[],[14,12]);
  const branches = [
    ["Front is ADJ → check the right pair",
      "The back is also ADJ. Headlights must be on the right or left.",
      [["HoR","Right matches → right"],["HoL","Right is OPP → left"]]],
    ["Right is ADJ → check the front pair",
      "The left is also ADJ. Headlights must be on the front or back.",
      [["HoF","Front matches → front"],["HoB","Front is OPP → back"]]],
    ["Neither is ADJ → diag",
      "Every headlights case has a visible ADJ pair. If both pairs are OPP, the swap is diagonal.",
      [["diag","OPP on both faces"]]],
  ];
  const buttons = flow.querySelectorAll(".counts button");
  let selected = 0, offset = 0;
  function draw() {
    buttons.forEach((button,i) => button.setAttribute("aria-pressed", i === selected));
    const [title, hint, cases] = branches[selected];
    flow.querySelector("h3").textContent = title;
    byId("cp-reason").textContent = hint;
    const cards = flow.querySelector(".corner-cards");
    cards.replaceChildren();
    for (const [name, rule] of cases) {
      const views = trainer.cases.find(item => item.name === name).views;
      // Hold the ADJ pair constant so only the deciding relationship changes.
      const shift = name === "HoR" || name === "HoB" ? 1 : 0;
      const card = diagram(cards,rule,views[(offset + shift) % 4]);
      const result = document.createElement("b");
      result.textContent = name;
      card.append(result);
    }
  }
  buttons.forEach((button,i) => button.onclick = () => { selected = i; draw(); });
  byId("cp-next").onclick = () => { offset = (offset + 1) % 4; draw(); };
  draw();
}
