"use strict";

const fundamentals = (() => {
  // Each view is an ordered pair of positions around an equator.
  function pairs(id, name, steps) {
    const views = [];
    for (const gap of steps) {
      for (let a = 0; a < 4; a++) {
        const b = (a + gap) % 4;
        views.push([a,b]);
      }
    }
    return { id, name, views };
  }

  return {
    id: "fundamentals", title: "Fundamentals",
    trainers: [{
      id: "aoc", revision: 2, format: "pair-v1", allColours: true, title: "Colour relationships",
      summary: "Practise ADJ, OPP and CORRECT on one pair at a time.",
      prompt: "Compare the two squares. Each selected axis uses the four colours around it.",
      question: "How do these colours relate?",
      axes: [["White","Yellow"], ["Red","Orange"], ["Blue","Green"]],
      cases: [
        pairs("adj", "ADJ", [1,3]),
        pairs("opp", "OPP", [2]),
        pairs("correct", "CORRECT", [0]),
      ],
    }],
  };
})();
if (typeof module !== "undefined") module.exports = fundamentals;
