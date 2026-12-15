"use strict";

const colours = [
  { name: "White", fill: "#f3f5fa" }, { name: "Yellow", fill: "#ffda45" },
  { name: "Red", fill: "#f3545b" }, { name: "Orange", fill: "#ff9647" },
  { name: "Blue", fill: "#5798ff" }, { name: "Green", fill: "#56d78c" },
];
// Each view lists the visible top-colour corner stickers for one AUF.
// Indices are the original SVG path numbers minus 3513.
const coCases = [
  { name: "Sune", views: [[0,11,12],[6,11,12],[8,11],[2,12]] },
  { name: "Antisune", views: [[8,9,14],[2,9],[0,14],[6,9,14]] },
  { name: "H", views: [[9,11],[12,14]] },
  { name: "Pi", views: [[11],[14],[9,12,14],[9,11,12]] },
  { name: "U", views: [[6,8,9,11],[2,8],[0,2],[0,6,12,14]] },
  { name: "T", views: [[2,8,9],[0,2,12],[0,6,11],[6,8,14]] },
  { name: "L", views: [[0,8,11],[2,6],[0,8,14],[2,6,9,12]] },
];

const byId = (id) => document.getElementById(id);
const choose = (items) => items[Math.floor(Math.random() * items.length)];
const stickers = Array.from({ length: 15 }, (_, index) => byId("path" + (3513 + index)));
const mode = new URLSearchParams(location.search).get("trainer");
const ep = mode === "ep";
const cp = mode === "cp";

// Side colours in front, right, back, left order for each possible top.
const rings = {
  White: [5,2,4,3], Yellow: [5,3,4,2],
  Green: [1,2,0,3], Blue: [1,3,0,2],
  Red: [5,1,4,0], Orange: [5,0,4,1],
};

// Positions and pieces run FR, RB, BL, LF. Piece i has sides i and i+1.
// Exchanging adjacent pieces puts headlights on the opposite face.
function permutationCase(name, a, b) {
  const pieces = [0,1,2,3];
  [pieces[a], pieces[b]] = [pieces[b], pieces[a]];
  const [fr, rb, , lf] = pieces;
  const views = [0,1,2,3].map(offset =>
    [lf + 1, fr, fr + 1, rb].map(side => (side + offset) % 4)
  );
  return { name, views };
}

// Edges at F, R, B, L by home face. Rotate the whole pattern, then
// vary the side colours independently. Only UF, UFR (both sides), UR show.
function edgeCase(name, edges, angles) {
  const views = [];
  for (let front = 0; front < angles; front++) {
    const right = (front + 1) % 4;
    for (let offset = 0; offset < 4; offset++) {
      views.push([edges[front], front, right, edges[right]].map(i => (i + offset) % 4));
    }
  }
  return { name, views };
}

const cases = ep ? [
  edgeCase("H",  [2,3,0,1], 1),
  edgeCase("Z",  [1,0,3,2], 2),
  // With back solved, Ua needs F → R → L → F. Ub reverses that cycle.
  edgeCase("Ua", [3,0,2,1], 4),
  edgeCase("Ub", [1,3,2,0], 4),
] : cp ? [
  permutationCase("diag", 0, 2),
  permutationCase("HoL", 0, 1),
  permutationCase("HoF", 1, 2),
  permutationCase("HoR", 2, 3),
  permutationCase("HoB", 3, 0),
] : coCases;

const cross = [1,3,4,5,7];
const orientedCorners = [0,2,6,8];
const selectedColours = new Set(["White", "Yellow"]);
const selectedCases = new Set(cp || ep ? cases.map(c => c.name) : ["Sune", "Antisune"]);
const setup = byId("setup");
const training = byId("training");
const answers = byId("answers");
const feedback = byId("feedback");
const next = byId("next");
let previewColour = colours[1];
let activeRound;
let answered = 0;
let correct = 0;
let audioContext;

async function playFeedbackSound(matched) {
  if (!window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== "running") await audioContext.resume();
    const start = audioContext.currentTime;
    const tones = matched
      ? [{ frequency: 740, offset: 0, duration: 0.16 }, { frequency: 988, offset: 0.08, duration: 0.20 }]
      : [{ frequency: 115, offset: 0, duration: 0.24 }];
    for (const { frequency, offset, duration } of tones) {
      const onset = start + offset;
      const end = onset + duration;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = matched ? "sine" : "sawtooth";
      oscillator.frequency.setValueAtTime(frequency, onset);
      gain.gain.setValueAtTime(0.001, onset);
      gain.gain.linearRampToValueAtTime(matched ? 0.14 : 0.09, onset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, end);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.addEventListener("ended", () => {
        oscillator.disconnect();
        gain.disconnect();
      }, { once: true });
      oscillator.start(onset);
      oscillator.stop(end);
    }
  } catch {
    // Visual feedback remains available if audio is blocked.
  }
}

function showCube(cornerView, colour) {
  const active = ep ? new Set() : new Set([...cross, ...(cp ? orientedCorners : cornerView)]);
  stickers.forEach((sticker, index) => {
    sticker.style.fill = active.has(index) ? colour.fill : "#565e71";
  });
  byId("active-colour").style.setProperty("--dot", colour.fill);
  if (cp || ep) {
    const ring = rings[colour.name];
    const sides = cornerView.map(side => ring ? colours[ring[side]] : colour);
    const positions = ep ? [10,11,14,13] : [9,11,14,12];
    positions.forEach((index, i) => stickers[index].style.fill = sides[i].fill);
    if (ep) {
      const [uf, front, right, ur] = sides.map(side => side.name);
      byId("cube-description").textContent =
        `Front edge ${uf}, front corner ${front}. Right corner ${right}, right edge ${ur}.`;
      return;
    }
    const [fl, fr, rf, rb] = sides.map(side => side.name);
    byId("cube-description").textContent =
      `${colour.name} top. Front left to right: ${fl}, ${fr}. Right front to back: ${rf}, ${rb}.`;
    return;
  }
  // Describe only visible stickers, so the accessible prompt also leaves the case to identify.
  const names = {
    0: "top front-left", 2: "top front-right", 6: "top back-left", 8: "top back-right",
    9: "front left", 11: "front right", 12: "right back", 14: "right front",
  };
  byId("cube-description").textContent =
    colour.name + " top cross. " + colour.name + " corner stickers on " +
    cornerView.map((index) => names[index]).join(", ") + ".";
}

function makeChoices(container, options, selection, onToggle) {
  options.forEach(({ name, fill }) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.setAttribute("aria-pressed", selection.has(name));
    const icon = document.createElement("span");
    icon.className = fill ? "dot" : "tick";
    icon.setAttribute("aria-hidden", "true");
    if (fill) icon.style.setProperty("--dot", fill);
    button.append(icon, name);
    button.addEventListener("click", () => {
      const selected = !selection.has(name);
      if (selected) selection.add(name);
      else selection.delete(name);
      button.setAttribute("aria-pressed", selected);
      onToggle(name, selected);
      updateSetup();
    });
    container.append(button);
  });
}

function updateSetup() {
  byId("colour-count").textContent = selectedColours.size + " selected";
  byId("case-count").textContent = selectedCases.size + " selected";
  const ready = selectedColours.size >= 1 && selectedCases.size >= 2;
  byId("start").disabled = !ready;
  byId("start-hint").textContent = ready ? (cp ? "Cases and colours are randomised." : "Cases, viewing angles and colours are randomised.") :
    "Select at least one colour and two cases.";
  showCube(cp || ep ? cases[2].views[0] : orientedCorners, previewColour);
}

function updateScore() {
  byId("score").textContent = correct + " / " + answered + " correct";
}

function showRound(message = "Choose a case.") {
  const pool = cases.filter(({ name }) => selectedCases.has(name));
  const colour = choose(colours.filter(({ name }) => selectedColours.has(name)));
  const chosenCase = choose(pool);
  const views = chosenCase.views.filter((view) =>
    activeRound?.name !== chosenCase.name || activeRound.colour !== colour || activeRound.view !== view
  );
  const view = choose(views);
  activeRound = { name: chosenCase.name, colour, view, answered: false };
  byId("stage-label").textContent = "Case " + (answered + 1);
  showCube(view, colour);
  answers.replaceChildren();
  pool.forEach(({ name }, index) => {
    const button = document.createElement("button");
    button.className = "answer";
    const key = document.createElement("kbd");
    key.textContent = index + 1;
    key.setAttribute("aria-hidden", "true");
    button.setAttribute("aria-keyshortcuts", index + 1);
    button.append(name, key);
    button.addEventListener("click", () => answer(name, button));
    answers.append(button);
  });
  feedback.className = message === "Choose a case." ? "feedback" : "feedback good";
  feedback.textContent = message;
  next.hidden = true;
  byId("question").focus();
}

function answer(name, clicked) {
  if (activeRound.answered) return;
  activeRound.answered = true;
  answered += 1;
  const matched = name === activeRound.name;
  void playFeedbackSound(matched);
  if (matched) {
    correct += 1;
    updateScore();
    showRound("Correct. " + name + ".");
    return;
  }
  updateScore();
  clicked.classList.add("incorrect");
  for (const button of answers.children) {
    if (button.firstChild.textContent === activeRound.name) button.classList.add("correct");
    button.disabled = true;
  }
  feedback.className = "feedback wrong";
  feedback.textContent = "The case was " + activeRound.name + ".";
  next.hidden = false;
  next.focus();
}

if (ep || cp || mode === "co") {
  byId("menu").hidden = true;
  byId("home").hidden = byId("drill").hidden = false;
  document.title = mode.toUpperCase() + " | Cube Trainer";
  if (cp) {
    document.querySelector(".intro h1").textContent = "Two-sided CP recognition";
    document.querySelector(".intro p").textContent =
      "Find the matching corner pair (headlights) on the left, front, right or back. Choose diag if there is no pair.";
    document.querySelector(".legend span:last-child").lastChild.textContent = "Hidden edges";
    byId("cases-heading").textContent = "CP cases";
    byId("question").textContent = "Which CP case is this?";
  }
  if (ep) {
    document.querySelector(".intro h1").textContent = "BH edge recognition";
    document.querySelector(".intro p").textContent =
      "Compare the front and right edges with the two stickers on the corner between them.";
    document.querySelector(".legend span:first-child").lastChild.textContent = "Top colour (hidden)";
    byId("cases-heading").textContent = "EP cases";
    byId("question").textContent = "Which EP case is this?";
  }
  initialiseTrainer();
}

function initialiseTrainer() {
  makeChoices(byId("colours"), colours, selectedColours, (name, selected) => {
    if (selected) previewColour = colours.find((colour) => colour.name === name);
    else if (previewColour.name === name) {
      previewColour = colours.find((colour) => selectedColours.has(colour.name)) ??
        { name: "Grey", fill: "#565e71" };
    }
  });
  makeChoices(byId("cases"), cases, selectedCases, () => {});
  updateSetup();

  byId("start").addEventListener("click", () => {
    answered = correct = 0;
    activeRound = undefined;
    setup.hidden = true;
    training.hidden = false;
    byId("score").hidden = false;
    updateScore();
    showRound();
  });
  next.addEventListener("click", () => showRound());
  byId("settings").addEventListener("click", () => {
    training.hidden = true;
    setup.hidden = false;
    byId("score").hidden = true;
    byId("stage-label").textContent = "Cube preview";
    updateSetup();
    byId("start").focus();
  });
  document.addEventListener("keydown", (event) => {
    if (training.hidden || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[1-7]$/.test(event.key) && !activeRound.answered) {
      answers.children[Number(event.key) - 1]?.click();
    }
  });
}
