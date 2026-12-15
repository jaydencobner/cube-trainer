"use strict";

const fundamentals = (() => {
  // Generate the same pair on either visible face. Null masks the other face.
  function pairs(id, name, steps) {
    const views = [];
    for (const gap of steps) {
      for (let a = 0; a < 4; a++) {
        const b = (a + gap) % 4;
        views.push([a,b,null,null], [null,null,a,b]);
      }
    }
    return { id, name, views };
  }

  return {
    id: "fundamentals", title: "Fundamentals",
    trainers: [{
      id: "aoc", revision: 1, allColours: true, title: "Colour relationships",
      summary: "Practise ADJ, OPP and CORRECT on one pair at a time.",
      prompt: "Compare the two coloured side stickers. Ignore the top face.",
      question: "How do these colours relate?",
      fixed: [0,1,2,3,4,5,6,7,8], sides: [9,11,14,12],
      cases: [
        pairs("adj", "ADJ", [1,3]),
        pairs("opp", "OPP", [2]),
        pairs("correct", "CORRECT", [0]),
      ],
    }],
  };
})();
if (typeof module !== "undefined") module.exports = fundamentals;
