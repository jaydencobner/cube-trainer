"use strict";

const bhGuideNames = {
  CsC:"Block", AsA:"Zebra", OsO:"Poles", OxO:"X-ray",
  CsA:"Lion", AsC:"Rhino", CsO:"Ladder", OsC:"Rope",
  AsO:"Lightning", OsA:"Rain", CxO:"Loop", OxC:"Ring"
};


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

function edgeGuide(guide, trainer, branches, read) {
  guide.querySelector(".lesson-grid").hidden = true;
  const flow = document.createElement("div");
  flow.id = "edge-flow";
  flow.innerHTML = `<div class="counts"></div><section aria-live="polite">
    <h3></h3><p></p><div class="edge-grid"></div></section>
    <button class="secondary" id="more-colours">Change colours</button>`;
  guide.append(flow);
  const bh = methods.flatMap(m => m.trainers).find(t => t.id === "bh");
  const pairs = document.createElement("div");
  pairs.className = "comparison-pairs";
  {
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
    flow.querySelector("section p").textContent = hint;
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
      const [result,why] = read(view);
      svg.setAttribute("aria-label",why);
      caption.textContent = caseLabel(bh,name,view) + " → " + caseLabel(trainer,result);
      card.append(svg,caption);
      grid.append(card);
    }
  }
  byId("more-colours").onclick = () => { offset = (offset+1)%4; draw(); };
  draw();
}

function bhGallery(guide,trainer) {
  guide.querySelector(".lesson-grid").hidden = true;
  const gallery = document.createElement("section");
  gallery.id = "bh-gallery";
  gallery.innerHTML = `<div class="bh-tools"><span></span>
    <button class="secondary">Change colours</button><button class="secondary">Next orientation</button></div>
    <div class="bh-cards"></div>
    <dialog aria-labelledby="bh-detail-title">
      <header><h3 id="bh-detail-title"></h3><button class="secondary" autofocus>Close</button></header>
      <div class="bh-example"></div><p></p><div class="bh-steps"></div>
    </dialog>`;
  guide.append(gallery);
  const dialog = gallery.querySelector("dialog");
  dialog.querySelector("button").onclick = () => dialog.close();
  let offset = 0, orientation = 0;
  const [colours,rotate] = gallery.querySelectorAll(".bh-tools button");
  colours.onclick = () => { offset = (offset+1)%4; draw(); };
  rotate.hidden = trainer.cases[0].views.length <= 4;
  rotate.onclick = () => { orientation = (orientation+4)%trainer.cases[0].views.length; draw(); };

  function explain(title,view,paints) {
    dialog.querySelector("h3").textContent = title;
    const example = dialog.querySelector(".bh-example");
    example.replaceChildren();
    comparisonDiagram(example,"",null,paints);
    const steps = dialog.querySelector(".bh-steps");
    steps.replaceChildren();
    const {sides} = bhPositions(view);
    const words = {CORRECT:"match",OPP:"opposite",ADJ:"adjacent"};
    function compare(cross) {
      const row = document.createElement("div");
      row.className = "comparison-pairs";
      steps.append(row);
      return [[0,cross?2:1],[3,cross?1:2]].map(([a,b],i)=>{
        const pair = [sides[a],sides[b]];
        const result = words[relation(view[a],view[b])];
        const label = (i ? "Right" : "Front") + " · " + result;
        const card = comparisonDiagram(row,label,pair,paints);
        const strip = document.createElement("span");
        strip.className = "edge-strip";
        for (const index of pair) {
          const dot = document.createElement("i");
          dot.style.backgroundColor = paints[index].fill;
          dot.title = paints[index].name;
          strip.append(dot);
        }
        card.append(strip);
        return result;
      });
    }
    const [front,right] = compare(false);
    const cues = {
      CsC:"Look for two solid bars. Both edges match the corner.",
      OsO:"Both edges are opposite their corner colours. Neither side forms a bar.",
      CsA:"Find the matching bar on the front. The right pair is adjacent.",
      AsC:"Find the matching bar on the right. The front pair is adjacent.",
      CsO:"The front forms a matching bar. The right pair is opposite.",
      OsC:"The right forms a matching bar. The front pair is opposite.",
      AsO:"Find the opposite pair on the right. The front pair is adjacent.",
      OsA:"Find the opposite pair on the front. The right pair is adjacent."
    };
    const hint = dialog.querySelector("p");
    if (front === "adjacent" && right === "adjacent") {
      hint.textContent = "Both pairs are adjacent. Now compare each edge with the other corner sticker.";
      const [a,b] = compare(true);
      steps.lastChild.before(Object.assign(document.createElement("b"),{textContent:"Across"}));
      const finish = document.createElement("p");
      finish.textContent = a === b ? (a === "match" ? "Both match across. Keep the code AsA." : "Both are opposite across.") :
        a === "match" ? "Only the front edge matches across. The right is opposite." : "Only the right edge matches across. The front is opposite.";
      steps.append(finish);
    } else {
      const code = readBH(view)[0];
      hint.textContent = view[4] || view[5] ?
        "Follow the pink pairs. Front · "+front+". Right · "+right+"." : cues[code];
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function draw() {
    const grid = gallery.querySelector(".bh-cards");
    grid.replaceChildren();
    const index = orientation+offset;
    const sample = trainer.cases[0].views[index];
    gallery.querySelector(".bh-tools span").textContent = bhCorners[sample[4] ?? 0]+" · "+bhEdges[sample[5] ?? 0];
    for (const item of trainer.cases) {
      const view = item.views[index];
      const aliases = caseNicknames.bh;
      const nickname = aliases?.[bhKey(item.id,view)] || aliases?.[item.id] || bhGuideNames[item.name];
      const paints = stickerColours(trainer,view,"Yellow");
      const button = document.createElement("button");
      button.setAttribute("aria-haspopup","dialog");
      comparisonDiagram(button,nickname,null,paints);
      const code = document.createElement("small");
      code.textContent = item.name;
      button.append(code);
      button.onclick = () => explain(nickname+" · "+item.name,view,paints);
      grid.append(button);
    }
  }
  draw();
}

const epBranches = [
  ["Same ends","Same first and last letter?", "CsC is solved, so it never appears in this subset. OsO is H. The other two are Z.",["CsC","OsO","AsA","OxO"]],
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
