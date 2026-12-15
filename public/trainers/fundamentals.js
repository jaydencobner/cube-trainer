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

  // ZBTrain edge notation: front comparison first, right comparison last.
  // Fix the corner at 0,1, then rotate the colour scheme around the top.
  // Both adjacent: crosswise CC is AsA, the other three take x names.
  function bhCase(name, front, right) {
    return {
      id: name.toLowerCase(), name,
      // Keep groups of four colour offsets for the Learn diagrams.
      views: [0,1,2].flatMap(twist => [0,1,2,3].flatMap(flips => [0,1,2,3].map(offset => {
        const view = [front,0,1,right].map(side => (side + offset) % 4);
        if (flips) return [...view, twist, flips];
        return twist ? [...view, twist] : view;
      }))),
    };
  }

  const bh = {
    id: "bh", revision: 3, title: "Baum–Harris recognition",
    summary: "Practise 12 patterns across corner twists and edge flips.",
    prompt: "Read front first, then right. For a flipped edge, use the sticker on top.",
    fixed: [0,1,2,3,4,5,6,7,8], sides: [10,11,14,13],
    cases: [
      bhCase("CsC",0,1), bhCase("AsA",1,0),
      bhCase("OsO",2,3), bhCase("OxO",3,2),
      bhCase("CsA",0,2), bhCase("AsC",3,1),
      bhCase("CsO",0,3), bhCase("OsC",2,1),
      bhCase("AsO",1,3), bhCase("OsA",2,0),
      bhCase("CxO",1,2), bhCase("OxC",3,0),
    ],
    presets: [
      ["All 12"], ["Symmetric","CsC","AsA","OsO","OxO"],
      ["CsA / AsC","CsA","AsC"], ["CsO / OsC","CsO","OsC"],
      ["AsO / OsA","AsO","OsA"], ["CxO / OxC","CxO","OxC"],
    ],
  };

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
    }, bh],
  };
})();
if (typeof module !== "undefined") module.exports = fundamentals;
