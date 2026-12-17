"use strict";

function createPermutationFlow(guide, trainer) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("section");
  flow.id = "cp-flow";
  flow.innerHTML = `
    <div class="comparison-pairs"></div>
    <p>C means matching colours, O means opposite colours and A means adjacent colours.
      <a href="trainer.html?trainer=aoc#learn">Learn AOC →</a></p>
    <h3>What’s on the opposite face?</h3>
    <div class="cp-rules">
      <div><b>Solved</b><strong>C ↔ C</strong>Each face has a matching pair. You see CC from every angle.</div>
      <div><b>Diagonal swap</b><strong>O ↔ O</strong>All four faces have opposite colours. You always see OO.</div>
      <div><b>Adjacent swap</b><strong>A ↔ A &nbsp; C ↔ O</strong>ADJ always faces ADJ. The matching pair always faces OPP.</div>
    </div>
    <p>The matching pair in an adjacent swap is called <b>headlights</b>. If you see OPP beside ADJ, the headlights are directly across from OPP.</p>
    <h3>Where do you see ADJ?</h3>
    <div class="counts" aria-label="Where is the ADJ pair?">
      <button class="secondary">Front</button>
      <button class="secondary">Right</button>
      <button class="secondary">Neither</button>
    </div>
    <section aria-live="polite">
      <p id="cp-reason"></p>
      <div class="corner-cards"></div>
    </section>
    <button id="cp-turn" class="secondary"></button>
    <button id="cp-next" class="secondary">Change colours</button>`;
  guide.append(flow);
  showPairs(flow.querySelector(".comparison-pairs"), [
    ["Front pair", [9,11]], ["Right pair", [14,12]]
  ]);
  const branches = [
    ["Front ADJ means back ADJ. Check the right pair to find the headlights.",
      ["HoR","Right matches → headlights on the right"],
      ["HoL","Right is OPP → headlights on the left"]],
    ["Right ADJ means left ADJ. Check the front pair to find the headlights.",
      ["HoF","Front matches → headlights on the front"],
      ["HoB","Front is OPP → headlights on the back"]],
    ["An adjacent swap always shows one ADJ pair. Without one, check for CC or OO.",
      ["Solved","CC → solved (skipped in the drill)"],
      ["diag","OO → diagonal swap"]]
  ];
  const buttons = flow.querySelectorAll(".counts button");
  const turn = byId("cp-turn");
  let selected = 0, offset = 0, reversed = false;
  function draw() {
    buttons.forEach((button,i) => button.setAttribute("aria-pressed", i === selected));
    const [hint,...cases] = branches[selected];
    byId("cp-reason").textContent = hint;
    turn.textContent = reversed ? "Show front and right" : "Reveal back and left";
    const cards = flow.querySelector(".corner-cards");
    cards.replaceChildren();
    for (const [name, rule] of cases) {
      const shift = name === "HoR" || name === "HoB" ? 1 : 0;
      const view = name === "Solved" ? [offset,offset,(offset+1)%4,(offset+1)%4]
        : trainer.cases.find(item => item.name === name).views[(offset + shift) % 4];
      // Each oriented corner carries consecutive colours. The missing corner
      // uses the only first colour absent from the three visible corners.
      const [a,b,,d] = view;
      const lf = (a+3)%4;
      const bl = 6-lf-b-d;
      const shown = reversed ? [(d+1)%4,bl,(bl+1)%4,lf] : view;
      const [first,second] = reversed ? ["Back","Left"] : ["Front","Right"];
      const caption = first+" "+relation(shown[0],shown[1])+" · "+second+" "+relation(shown[2],shown[3]);
      const card = comparisonDiagram(cards,caption,null,stickerColours(trainer,shown,"Yellow"));
      const result = document.createElement("b");
      result.textContent = (reversed ? "Original case · " : "") + caseLabel(trainer,name);
      const explanation = document.createElement("p");
      explanation.textContent = rule;
      card.append(result,explanation);
    }
  }
  buttons.forEach((button,i) => button.onclick = () => { selected = i; reversed = false; draw(); });
  turn.onclick = () => { reversed = !reversed; draw(); };
  byId("cp-next").onclick = () => { offset = (offset+1)%4; draw(); };
  draw();
}
