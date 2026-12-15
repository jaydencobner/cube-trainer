"use strict";

// The browser loads the method scripts before this file, including on file://.
const methods = [
  typeof module === "undefined" ? fourLLL : require("./4lll.js"),
  typeof module === "undefined" ? fundamentals : require("./fundamentals.js"),
];

const buildAdvanced = typeof module === "undefined" ? advancedLastLayer : require("./advanced.js").advancedLastLayer;
methods.push(buildAdvanced(methods[1].trainers.find(t => t.id === "bh")));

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

function stickerColours(trainer, view, top) {
  const { colours, rings } = cubePalette;
  if (trainer.format === "pair-v1") return view.map(i => colours[rings[top]?.[i]]);
  const active = new Set(trainer.fixed);
  if (!trainer.sides) view.forEach(i => active.add(i));
  const ring = rings[top];
  const colour = colours.find(c => c.name === top);
  return Array.from({ length: 15 }, (_, i) => {
    const side = trainer.sides?.indexOf(i) ?? -1;
    if (trainer.format === "corner-pairs-v2" && side >= 0 && view[side] === 4) return colour;
    return side >= 0 && ring && view[side] != null ? colours[ring[view[side]]] : active.has(i) ? colour : null;
  });
}

if (typeof module !== "undefined") module.exports = { methods, cubePalette, stickerColours };
