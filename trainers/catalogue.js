"use strict";

// The browser loads the method scripts before this file, including on file://.
const methods = [
  typeof module === "undefined" ? fourLLL : require("./4lll.js"),
];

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

if (typeof module !== "undefined") module.exports = { methods, cubePalette };
