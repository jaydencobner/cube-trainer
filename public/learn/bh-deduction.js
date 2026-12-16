"use strict";

const bhGuideNames = {
  CsC:"Rails", AsA:"Zebra", OsO:"Poles", OxO:"X-ray",
  CsA:"Ladder", AsC:"Rope", CsO:"Lion", OsC:"Rhino",
  AsO:"Lightning", OsA:"Rain", CxO:"Loop", OxC:"Ring"
};
const bhTurns = ["Visible", "Next · 90°", "Opposite · 180°", "Previous · 270°"];
const bhSides = ["Front + right","Right + back","Back + left","Left + front"];
const bhSequences = deductionTable(zbTrainers.bh,zbTrainers.pll);
function bhSequence(view) {
  return bhSequences.get(view[6]).rows.find(row => row.sequence[0] === view[8]);
}

function bhAnswerLabel(code) {
  const mode = byId("bh-names").value;
  if (mode === "codes") return code;
  const nickname = name => caseNicknames.bh?.[name.toLowerCase()] || bhGuideNames[name];
  const label = nickname(code);
  const duplicate = Object.keys(bhGuideNames).some(k => k !== code && nickname(k) === label);
  return mode === "names" && !duplicate ? label : label + " · " + code;
}

function bhSequenceDiagram(parent,cp,row,colour,offset=0,target=0) {
  const angles = deductionAngles(cp);
  const bases = bhSequences.get(cp).cp;
  const strip = document.createElement("div");
  strip.className = "bh-strip";
  row.sequence.forEach((code,i) => {
    const card = document.createElement("div");
    if (target && i === target) card.className = "bh-target";
    const title = document.createElement("small");
    title.textContent = angles[i] + " · " + i*90 + "°";
    const preview = document.createElement("div");
    // Each turn brings a different physical corner to the front.
    const view = [row.ep[i],bases[i],bases[i]+1,row.ep[(i+1)%4]].map(v => (v+offset)%4);
    createCube(zbTrainers.bh,preview)(view,colour);
    const name = document.createElement("strong");
    name.textContent = bhAnswerLabel(code);
    card.append(title,preview,name);
    strip.append(card);
  });
  parent.append(strip);
}

function bhReason(cp,turn,sequence) {
  const [visible,next,opposite] = sequence;
  const target = sequence[turn];
  if (sequence.every(name => name === visible)) return "This pattern stays the same from all four sides.";
  if (visible === opposite && next === sequence[3])
    return "These two alternate. A half turn returns to the starting pattern.";
  if (cp.startsWith("Ho") && turn === 2) {
    const first = ["AsC","AsO"].includes(visible);
    if (first || ["CsA","OsA"].includes(visible)) {
      const axis = first ? "front or back" : "left or right";
      const partner = first ? (visible === "AsC" ? "AsO" : "AsC") : (visible === "CsA" ? "OsA" : "CsA");
      return bhAnswerLabel(visible) + " swaps with " + bhAnswerLabel(partner) +
        " only with headlights on the " + axis + ". Otherwise it stays the same.";
    }
  }
  if (target === visible) return "This pattern repeats. Check the headlights column to tell the views apart.";
  const move = ["","one place forward","two places across","one place back"][turn];
  return "From the first picture, go " + move + " in the cycle.";
}

function bhReview(view,colour) {
  const panel = byId("bh-review");
  const row = bhSequence(view);
  const [cp,turn] = view.slice(6);
  panel.replaceChildren();
  const note = document.createElement("p");
  note.textContent = row.pll + " · " + bhAnswerLabel(view[8]) + " → " + bhAnswerLabel(row.sequence[turn]) +
    ". " + (view[4] || view[5] ? "Shown with pieces oriented in place." : "Keep the top fixed.");
  panel.append(note);
  const reason = document.createElement("p");
  reason.textContent = bhReason(cp,turn,row.sequence);
  panel.append(reason);
  bhSequenceDiagram(panel,cp,row,colour,view[1],turn);
  panel.hidden = false;
}

function setupBHDeductions(trainer,refresh) {
  byId("learn").hidden = true;
  byId("bh-controls").hidden = false;
  byId("bh-hint").hidden = false;
  byId("bh-assisted").addEventListener("change",refresh);
  byId("bh-study").hidden = false;
  byId("cases-heading").textContent = "Hidden answers";
  function filter() {
    const cp = byId("bh-cp").value || "Solved";
    const turn = byId("bh-turn").value || "2";
    const mode = byId("bh-orientation").value || "upright";
    trainer.cases.forEach((item,i) => {
      item.views = zbTrainers.bhd.cases[i].views.filter(v =>
        (cp === "all" || cp === v[6] || (cp === "heads" && v[6].startsWith("Ho"))) &&
        (turn === "all" || Number(turn) === v[7]) &&
        (mode === "all" || (mode === "upright" && !v[4] && !v[5]) ||
          (mode === "twist" && v[4] && !v[5]) || (mode === "flip" && !v[4] && v[5])));
    });
  }
  for (const id of ["bh-cp","bh-turn","bh-orientation","bh-names"]) {
    byId(id).addEventListener("change",() => {
      filter();
      refresh();
      if (byId("bh-study").open) drawBHBook();
    });
  }
  byId("bh-study").addEventListener("toggle",() => {
    if (byId("bh-study").open) drawBHBook();
  });
  filter();
}

function drawBHBook() {
  const book = byId("bh-book");
  book.replaceChildren();
  const add = (tag,text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    book.append(node);
    return node;
  };
  const map = add("section","");
  map.className = "bh-map";
  mountBHMap(map,byId("bh-cp").value);
  add("p","During study, start with an angle you know and predict another view of the same case. Check the pictures to resolve lookalikes. During a solve, aim to recognise the case directly without working through these deductions. Use your usual COLL read. Imagine orienting the pieces in place. Keep the top fixed and move one column for next, two for opposite or three for previous. Wrap around at the end.");
  add("p","Personal BH names override the guide names. L and R in the four mirror pairs indicate the matching edge on the left or right of the picture.");
  for (const [cp,title,hint] of [
    ["Solved","Corners solved","Rails and Poles stay fixed. Zebra and X-ray alternate. The two U permutations run in mirrored cycles."],
    ["diag","Diag","Lion and Rhino stay fixed. Loop and Ring alternate. For V and Y, practise the two pairs across from one another."],
    ["HoF","Headlights","Start in the column where the headlights would be after untwisting. Read HoF → HoL → HoB → HoR. A half turn exchanges front with back and left with right."]
  ]) {
    const section = add("details","");
    const summary = document.createElement("summary");
    summary.textContent = title;
    const text = document.createElement("p");
    text.textContent = hint.replace(/Rails|Poles|Zebra|X-ray|Lion|Rhino|Loop|Ring/g, name =>
      bhAnswerLabel(Object.keys(bhGuideNames).find(k => bhGuideNames[k] === name)));
    section.append(summary,text);
    if (cp === "HoF") {
      const cue = document.createElement("p");
      cue.textContent = "Opposite shortcuts · Front or back headlights exchange " +
        bhAnswerLabel("AsC") + " and " + bhAnswerLabel("AsO") + ". Left or right exchange " +
        bhAnswerLabel("CsA") + " and " + bhAnswerLabel("OsA") + ". The other pair stays fixed.";
      section.append(cue);
    }
    const used = new Set();
    for (const row of bhSequences.get(cp).rows) {
      if (used.has(row.pll)) continue;
      used.add(row.pll);
      const heading = document.createElement("h3");
      heading.textContent = row.pll;
      section.append(heading);
      bhSequenceDiagram(section,cp,row,cubePalette.colours[0]);
    }
    section.open = cp === "Solved";
  }
}
