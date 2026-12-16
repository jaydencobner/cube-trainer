"use strict";

function comparisonDiagram(parent, label, highlighted, paints) {
  const svg = byId("svg1").cloneNode(true);
  for (let i=0; i<15; i++) {
    const path = svg.querySelector("#path" + (3513+i));
    if (highlighted) {
      const topFill = paints ? (paints[i] === paints[4] && paints[4].fill) : (i < 9 && "#ffdf39");
      path.style.fill = highlighted.includes(i) ? "#ff32da" : topFill || "#666b78";
    } else path.style.fill = paints[i]?.fill ?? "#565e71";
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

function showPairs(parent, pairs) {
  parent.replaceChildren();
  for (const [label, indices] of pairs) comparisonDiagram(parent, label, indices);
}

function setupGuide(trainer) {
  const guide = byId("learn");
  if (trainer.id === "oll" || trainer.id === "ollcp") return setupOLL(guide,trainer);
  if (trainer.id === "zbll" || trainer.id === "1lll") return setupZBLL(guide,trainer);
  const lesson = lessons[trainer.id] ?? (trainer.groups ? subsetLesson(trainer) : null);
  if (!lesson) { guide.hidden = true; return; }
  byId("learn-title").textContent = "Learn " + trainer.id.toUpperCase() + " recognition";
  byId("lesson-lead").textContent = lesson.lead;
  byId("lesson-cue").textContent = lesson.cue;
  if (location.hash === "#learn") guide.open = true;
  if (trainer.id === "bh") {
    byId("lesson-lead").textContent = "Choose a pattern to see which stickers to compare.";
    const link = document.createElement("a");
    link.href = "trainer.html?trainer=aoc#learn";
    link.textContent = "Learn AOC →";
    byId("lesson-cue").append(" ", link);
    guide.addEventListener("toggle", () => {
      if (guide.open && !byId("bh-gallery")) bhGallery(guide,trainer);
    });
    return;
  }
  if (trainer.id === "pll" && trainer.group === "Solved") {
    guide.addEventListener("toggle", () => {
      if (guide.open && !byId("edge-flow")) edgeGuide(guide, trainer, epBranches, lesson.read);
    });
    return;
  }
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
    label.textContent = caseLabel(trainer,name);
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
    }
    const coll = trainer.id === "coll";
    if (coll) {
      byId("variation").textContent = "Next angle";
      byId("rules").className = "comparison-pairs coll-pairs";
    }
    let item = trainer.cases[0], index = 0;
    const buttons = trainer.cases.map(entry => {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = caseLabel(trainer,entry.name);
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
      if (coll) {
        const diagrams = byId("rules");
        diagrams.replaceChildren();
        const pairs = collPairs(view, trainer.group);
        if (trainer.group !== "Oriented") {
          const indices = pairs.flatMap(pair => pair.indices.map(i => trainer.sides[i]));
          comparisonDiagram(diagrams, "Angle", indices, stickerColours(trainer,view,top));
        }
        for (const pair of pairs) {
          const indices = pair.indices.map(i => trainer.sides[i]);
          comparisonDiagram(diagrams, pair.label,
            indices, stickerColours(trainer,view,top));
        }
      }
      const reason = lesson.read(view, top)[1];
      byId("explanation").textContent = caseLabel(trainer,item.name) + " · " + reason;
      if (svg) svg.setAttribute("aria-label", top + " top. " + reason);
    }
    byId("variation").onclick = () => { index++; draw(); };
    draw();
  });
}

function subsetLesson(trainer) {
  if (trainer.id === "pll" && trainer.group === "Solved") return {
    lead: "Start with the BH name. Are the first and last letters the same?",
    cue: "Same ends → solved, H or Z. Different ends → Ua or Ub. Check the middle letter next.",
    read: readEP,
  };
  if (trainer.id === "pll") return {
    lead: trainer.group + " · Read the BH name, then look up the PLL below.",
    cue: "The corner pattern stays fixed for this drill. Changing it can change the answer for the same four stickers.",
    rows: trainer.cases.map(item => [item.name, [...new Set(item.views.map(v => readBH(v)[0]))].join(" / ")]),
    read: view => [null, trainer.group + " + " + readBH(view)[0]],
  };
  if (trainer.group === "Oriented") return {
    lead: lessons.cp.lead,
    cue: "If either pink pair is ADJ, choose Adj. If both pairs are OPP, choose Diag.",
    rows: [],
    read(view) {
      const [name, reason] = lessons.cp.read([view[1],view[3],view[4],view[6]]);
      return [name === "diag" ? "Diag" : "Adj", reason];
    },
  };
  const cues = {
    L: "Compare the two diagonally opposite top stickers. Keep the one that stays pink and compare it with the pink side sticker.",
    H: "Start above the two matching top-colour stickers on the side. Compare that pair on top, then the opposite pair. Two OPP pairs give H1, two ADJ give H2, one match and one OPP give H3, and two matches give H4.",
    Pi: "One top-colour sticker on the front? Read right then left. One on the right? Read front then back. If you see three in total, reverse that order.",
  };
  return {
    lead: trainer.group + " · Follow the two pink pairs as you change the angle.",
    cue: cues[trainer.group] ?? "Compare the two pink stickers on top. Keep the one that stays pink for the second look and compare it with the pink side sticker.",
    rows: [],
    read(view) {
      const pairs = collPairs(view, trainer.group);
      const readings = pairs.map(({label, indices:[a,b]}) => label + " " + relation(view[a],view[b]));
      if (trainer.group === "Pi" && pairs.every(({indices:[a,b]}) => relation(view[a],view[b]) === "ADJ")) {
        const vertical = view[2] === view[7];
        readings.push(vertical ? "Both ADJ. The nearest and farthest corners match. That gives Pi2 when reading left and right pairs, Pi4 when reading front and back pairs." :
          "Both ADJ. The left and right corners match. That gives Pi4 when reading left and right pairs, Pi2 when reading front and back pairs.");
      }
      if (["Sune","Antisune","T","U","L"].includes(trainer.group)) {
        const [{indices:[a,shared]}, {indices:[,b]}] = pairs;
        if (relation(view[a],view[shared]) === "ADJ" && relation(view[shared],view[b]) === "ADJ") {
          const tie = relation(view[a],view[b]) === "CORRECT" ? "match" : "are opposite";
          readings.push("Both ADJ. The two non-shared stickers " + tie + ".");
        }
      }
      return [null, readings.join(" · ")];
    },
  };
}
