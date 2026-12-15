"use strict";

function createCornerFlow(guide, trainer) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("div");
  flow.id = "co-flow";
  guide.append(flow);
  const branches = [
    {
      question: "How many top-colour stickers can you see on the two sides combined?",
      choices: [["H","Two together on one face"],["Pi","One or three in total"]],
    },
    {
      question: "Which end of the face shows the top colour?",
      hint: "Look at the front or right face. At least one will show the top colour. Read left and right within that face. If both show it, either gives the same answer.",
      choices: [["Sune","Right end"],["Antisune","Left end"]],
    },
    {
      question: "Are the two corners diagonal or next to each other?",
      hint: "Diagonal → L. If they’re next to each other, count the top-colour stickers on the two sides combined.",
      choices: [["L","Diagonal"],["U","Adjacent · zero or two visible"],["T","Adjacent · one visible"]],
    },
  ];
  const counts = document.createElement("div");
  counts.className = "counts";
  const panel = document.createElement("section");
  const next = document.createElement("button");
  next.className = "secondary";
  next.textContent = "Next angle";
  flow.append(counts, panel, next);
  let count = 1, angle = 0;

  function draw() {
    const branch = branches[count];
    panel.replaceChildren();
    const title = document.createElement("h3");
    title.textContent = branch.question;
    panel.append(title);
    if (branch.hint) {
      const hint = document.createElement("p");
      hint.textContent = branch.hint;
      panel.append(hint);
    }
    const cards = document.createElement("div");
    cards.className = "corner-cards";
    panel.append(cards);
    for (const [name, rule] of branch.choices) {
      const { views } = trainer.cases.find(item => item.name === name);
      // Compare Sune and Antisune with the very same corner facing up.
      const view = count === 1 ? views.find(v => v.includes([0,6,8,2][angle])) : views[angle % views.length];
      const svg = byId("svg1").cloneNode(true);
      for (let i=0; i<15; i++) {
        const sticker = svg.querySelector("#path" + (3513+i));
        sticker.style.fill = trainer.fixed.includes(i) || view.includes(i) ? "#ffdf39" : "#565e71";
      }
      for (const el of svg.querySelectorAll("[id]")) el.removeAttribute("id");
      for (const attr of ["id","aria-labelledby","aria-describedby"]) svg.removeAttribute(attr);
      svg.setAttribute("aria-label", lessons.co.read(view)[1]);
      const card = document.createElement("div");
      const label = document.createElement("strong");
      label.textContent = rule + " → " + caseLabel(trainer,name);
      card.append(svg,label);
      cards.append(card);
    }
  }

  branches.forEach((_, i) => {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = i + " up";
    button.setAttribute("aria-pressed", i === count);
    button.onclick = () => {
      count = i;
      angle = 0;
      for (const b of counts.children) b.setAttribute("aria-pressed", b === button);
      draw();
    };
    counts.append(button);
  });
  next.onclick = () => { angle = (angle + 1) % 4; draw(); };
  draw();
}
