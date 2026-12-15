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

function edgeGuide(guide, trainer, branches) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("div");
  flow.id = "edge-flow";
  flow.innerHTML = `<div class="counts"></div><section aria-live="polite">
    <h3></h3><p></p><div class="edge-grid"></div></section>
    <button class="secondary" id="more-colours">Change colours</button>`;
  guide.append(flow);
  const bh = methods.flatMap(m => m.trainers).find(t => t.id === "bh");
  const grid = flow.querySelector(".edge-grid");
  let selected = 0, offset = 0;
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
    flow.querySelector("p").textContent = hint;
    grid.replaceChildren();
    for (const name of names) {
      const view = bh.cases.find(c => c.name === name).views[offset];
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
      caption.textContent = trainer.id === "bh" ? name : name + " → " + result;
      card.append(svg,caption);
      if (trainer.id === "bh") {
        const strip = document.createElement("div");
        strip.className = "edge-strip";
        // Group the stickers being compared using the actual cube colours.
        const cross = selected === 3;
        for (const i of (cross ? [10,14,13,11] : [10,11,13,14])) {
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
  ["Front C","What’s the right pair?", "The front edge matches its corner. Read the right pair to finish the name. The two pairs below each cube show front first, then right.",["CsC","CsA","CsO"]],
  ["Front O","What’s the right pair?", "The front edge is opposite its corner. Read the right pair to finish the name.",["OsC","OsA","OsO"]],
  ["Front A","Is the right pair ADJ too?", "If the right pair matches or is opposite, keep the straight reading. If both are ADJ, choose Both A.",["AsC","AsO"]],
  ["Both A","Compare each edge with the corner sticker on the other face.", "Below each cube, the first pair starts at the front edge and the second at the right edge. Two matches keep the name AsA. Otherwise use x between the two new letters.",["AsA","CxO","OxC","OxO"]],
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
