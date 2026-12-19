"use strict";

// The browser loads the method scripts before this file, including on file://.
const methods = [
  typeof module === "undefined" ? fundamentals : require("./fundamentals.js"),
];

// Keep archived definitions available to storage and historical reports.
// Only the active methods ship to the browser and appear in the public API.
const fourLookSources = Object.fromEntries(methods[0].trainers
  .filter(t => ["eo","co","cp","bh"].includes(t.id)).map(t => [t.id,t]));
function fourLookTrainer() {
  const stages = ["eo","co","cp","bh"];
  const cases = stages.flatMap(stage => fourLookSources[stage].cases.flatMap(item => {
    // After CP, the corner is upright and both edges are oriented.
    // Block would mean the last layer is already solved.
    if (stage === "bh" && item.name === "CsC") return [];
    const views = stage === "bh" ? item.views.filter(view => view.length === 4) : item.views;
    if (!views.length) return [];
    // Keep stage IDs distinct in session history.
    return [{
      id:stage+"-"+item.id, name:stage.toUpperCase()+" · "+item.name,
      stage, label:item.name, views:views.map(view => [stage,...view])
    }];
  }));
  return {
    id:"4lll", revision:2, title:"Four-look last layer", stages, cases,
    summary:"Identify EO, CO, CP and BH in sequence.",
    prompt:"EO → CO → CP → BH. Get each step right to advance. After CP, the corners are solved. Choose the BH pattern to finish the round."
  };
}
methods[0].trainers.push(fourLookTrainer());
const activeMethods = methods.slice();
if (typeof module !== "undefined") {
  const bh = fourLookSources.bh;
  const advanced = require("./advanced.js").advancedLastLayer(bh);
  const archived = require("./deductions.js").deductionTrainer(bh,advanced.trainers.find(t => t.id === "pll"));
  // Keep historical BH deduction records linked to their original method.
  methods[0] = {...methods[0], trainers:[...methods[0].trainers, archived]};
  methods.push(advanced);
}

const zbRecognition = (typeof module === "undefined" ? buildZBRecognition :
  require("./zb-recognition.js"))(fourLookSources);
const experimental = {id:"experimental", title:"Experimental", trainers:[zbRecognition.trainer]};
methods.push(experimental);
activeMethods.push(experimental);

const cubePalette = (() => {
  const colours = [
    { name: "White", fill: "#f3f5fa" }, { name: "Yellow", fill: "#ffda45" },
    { name: "Red", fill: "#f3545b" }, { name: "Orange", fill: "#ff9647" },
    { name: "Blue", fill: "#5798ff" }, { name: "Green", fill: "#56d78c" },
  ];
  // Side colours in front, right, back, left order for each possible top.
  const rings = {
    White: [5,2,4,3], Yellow: [5,3,4,2],
    Green: [1,2,0,3], Blue: [1,3,0,2],
    Red: [5,1,4,0], Orange: [5,0,4,1],
  };

  return { colours, rings };
})();

// Rotate the U, F and R stickers together. The two BH letters always
// refer to the same physical corner colours, regardless of twist.
const bhCorners = ["Upright","Front twist","Right twist"];
const bhEdges = ["Neither flipped","Front flipped","Right flipped","Both flipped"];

// The original key remains the default nickname for every orientation.
function bhKey(id, view) {
  const twist = view[4] ?? 0, flips = view[5] ?? 0;
  return twist || flips ? id + "-" + twist + "-" + flips : id;
}

function bhPositions(view) {
  const [top,front,right] = [[2,11,14],[11,14,2],[14,2,11]][view[4] ?? 0];
  const flips = view[5] ?? 0;
  return {
    active:[4,top,flips & 1 ? 10 : 1,flips & 2 ? 13 : 5],
    sides:[flips & 1 ? 1 : 10,front,right,flips & 2 ? 5 : 13],
  };
}

function stickerColours(trainer, view, top) {
  if (trainer.id === "zb") view = view.slice(1);
  if (trainer.id === "4lll") {
    return stickerColours(fourLookSources[view[0]],view.slice(1),top);
  }
  const { colours, rings } = cubePalette;
  if (trainer.format === "pair-v1") return view.map(i => colours[rings[top]?.[i]]);
  const bh = ["bh","bhd"].includes(trainer.id) ? bhPositions(view) : null;
  const sides = bh?.sides ?? trainer.sides;
  const active = new Set(bh?.active ?? trainer.fixed);
  if (trainer.id === "ollcp" || trainer.id === "1lll") {
    const topEdges = [1,5,7,3], sideEdges = [10,13,null,null];
    topEdges.forEach((edge,i) => active.add(view[8+i] ? sideEdges[i] : edge));
  }
  if (!trainer.sides) view.forEach(i => active.add(i));
  const ring = rings[top];
  const front = view[8] ? 1 : 10, right = view[9] ? 5 : 13;
  const colour = colours.find(c => c.name === top);
  return Array.from({ length: 15 }, (_, i) => {
    if (trainer.id === "1lll" && (i === front || i === right))
      return colours[ring[view[i === front ? 12 : 13]]];
    const side = sides?.indexOf(i) ?? -1;
    if (trainer.format === "corner-pairs-v2" && side >= 0 && view[side] === 4) return colour;
    return side >= 0 && ring && view[side] != null ? colours[ring[view[side]]] : active.has(i) ? colour : null;
  });
}

if (typeof module !== "undefined") module.exports = { methods, activeMethods, cubePalette, stickerColours, bhKey };
