"use strict";

// The first comparison always starts at the front edge, even when crossing.
function readBH([front, leftCorner, rightCorner, right]) {
  const a = relation(front,leftCorner), b = relation(right,rightCorner);
  const straight = a[0] + "s" + b[0];
  if (straight !== "AsA") return [straight, "Front " + a + ", right " + b + ". Read straight → " + straight + "."];
  const x = relation(front,rightCorner), y = relation(right,leftCorner);
  if (x === "CORRECT" && y === "CORRECT") return ["AsA","Both pairs are ADJ. Both edges match across, so keep AsA."];
  const name = x[0] + "x" + y[0];
  return [name, "Both pairs are ADJ. Compare across from the front edge first. " + x + " then " + y + " → " + name + "."];
}

const straightPairs = [
  ["1 · Front pair", [10,11]], ["2 · Right pair", [13,14]]
];
const crossedPairs = [
  ["1 · Front edge + right corner", [10,14]], ["2 · Right edge + front corner", [13,11]]
];

function edgeGuide(guide, trainer, branches) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("div");
  flow.id = "edge-flow";
  flow.innerHTML = `<div class="counts"></div><section aria-live="polite">
    <h3></h3><p></p><div class="edge-grid"></div></section>
    <button class="secondary" id="more-colours">Change colours</button>`;
  guide.append(flow);
  const bh = methods.flatMap(m => m.trainers).find(t => t.id === "bh");
  const isBH = trainer.id === "bh";
  const pairs = document.createElement("div");
  pairs.className = "comparison-pairs";
  if (isBH) flow.prepend(pairs);
  else {
    const reminder = document.createElement("details");
    reminder.className = "bh-reminder";
    reminder.innerHTML = `<summary>Which stickers give the BH letters?</summary>
      <p>Read straight (s) first. The front edge gives the first letter.</p>
      <div class="comparison-pairs"></div>
      <p>If both pairs are ADJ, compare across (x). Two matches across give AsA.</p>`;
    showPairs(reminder.querySelector(".comparison-pairs"), straightPairs);
    showPairs(pairs, crossedPairs);
    reminder.append(pairs);
    flow.prepend(reminder);
  }
  const grid = flow.querySelector(".edge-grid");
  let selected = 0, offset = 0, orientation = 0;
  const examples = isBH ? trainer : bh;
  if (isBH) {
    const hint = document.createElement("p");
    hint.textContent = "For a flipped edge, read its sticker on top. When the corner’s top colour moves to the front, the front reference moves right and the right reference moves up. When it moves right, the front reference moves up and the right reference moves to the front.";
    pairs.after(hint);
    if (examples.cases[0].views.length > 4) {
      const rotate = document.createElement("button");
      rotate.className = "secondary";
      rotate.textContent = "Next orientation";
      rotate.onclick = () => { orientation = (orientation + 4) % examples.cases[0].views.length; draw(); };
      hint.after(rotate);
    }
  }
  const buttons = branches.map(([label],i) => {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = label;
    button.onclick = () => { selected = i; draw(); };
    flow.querySelector(".counts").append(button);
    return button;
  });

  function draw() {
    const [,title,hint,names] = branches[selected];
    buttons.forEach((button,i) => button.setAttribute("aria-pressed", i === selected));
    flow.querySelector("h3").textContent = title;
    flow.querySelector("section p").textContent = hint;
    const sample = examples.cases[0].views[orientation + offset];
    const {sides} = bhPositions(sample);
    const cross = branches[selected] === bhBranches[3];
    const comparisons = [
      ["1 · Front edge", [sides[0], sides[cross ? 2 : 1]]],
      ["2 · Right edge", [sides[3], sides[cross ? 1 : 2]]],
    ];
    if (isBH) {
      pairs.replaceChildren();
      for (const [label, indices] of comparisons)
        comparisonDiagram(pairs,label,indices,stickerColours(bh,sample,"Yellow"));
    }
    grid.replaceChildren();
    for (const name of names) {
      const view = examples.cases.find(c => c.name === name).views[orientation + offset];
      const svg = byId("svg1").cloneNode(true);
      const paints = stickerColours(bh,view,"Yellow");
      for (let i=0; i<15; i++) {
        svg.querySelector("#path"+(3513+i)).style.fill = paints[i]?.fill ?? "#565e71";
      }
      for (const el of svg.querySelectorAll("[id]")) el.removeAttribute("id");
      for (const attr of ["id","aria-labelledby","aria-describedby"]) svg.removeAttribute(attr);
      const card = document.createElement("div");
      const caption = document.createElement("b");
      const [result,why] = lessons[trainer.id].read(view);
      svg.setAttribute("aria-label",why);
      caption.textContent = isBH ? caseLabel(bh,name,view) : caseLabel(bh,name,view) + " → " + caseLabel(trainer,result);
      card.append(svg,caption);
      if (isBH) {
        const strip = document.createElement("div");
        strip.className = "edge-strip";
        // Group the stickers being compared using the actual cube colours.
        for (const i of comparisons.flatMap(([, indices]) => indices)) {
          const dot = document.createElement("i");
          dot.style.backgroundColor = paints[i].fill;
          dot.title = paints[i].name;
          strip.append(dot);
        }
        card.append(strip);
      }
      grid.append(card);
    }
  }
  byId("more-colours").onclick = () => { offset = (offset+1)%4; draw(); };
  draw();
}

const bhBranches = [
  ["Front C","What’s the right pair?", "The front edge matches its reference. Read the right pair to finish the name. The two pairs below each cube show front first, then right.",["CsC","CsA","CsO"]],
  ["Front O","What’s the right pair?", "The front edge is opposite its reference. Read the right pair to finish the name.",["OsC","OsA","OsO"]],
  ["Front A","Is the right pair ADJ too?", "If the right pair matches or is opposite, keep the straight reading. If both are ADJ, choose Both A.",["AsC","AsO"]],
  ["Both A","Swap the two corner references and compare again.", "Below each cube, the first pair starts at the front edge and the second at the right edge. Two matches keep the name AsA. Otherwise use x between the two new letters.",["AsA","CxO","OxC","OxO"]],
];

const epBranches = [
  ["Same ends","Same first and last letter?", "CsC is solved, so it never appears in the EP drill. OsO is H. The other two are Z.",["CsC","OsO","AsA","OxO"]],
  ["Different · s","Follow C → A → O → C.", "One step forward is Ua. One step backwards is Ub. Reverse the two letters to get the mirror.",["CsA","AsC","AsO","OsA","OsC","CsO"]],
  ["Different · x","Which letter comes first?", "C first gives Ua. O first gives Ub. These two patterns mirror one another.",["CxO","OxC"]],
];

function readEP(view) {
  const [code] = readBH(view);
  const [first,middle,last] = code;
  if (first === last) {
    const name = code === "CsC" ? "Solved" : code === "OsO" ? "H" : "Z";
    return [name, code + " has matching outer letters → " + name + "."];
  }
  if (middle === "x") {
    const name = first === "C" ? "Ua" : "Ub";
    return [name, code + " starts with " + first + " → " + name + "."];
  }
  const forward = "CAOC".includes(first + last);
  return [forward ? "Ua" : "Ub", code + " goes " + (forward ? "forward" : "backwards") + " around C → A → O → C."];
}
