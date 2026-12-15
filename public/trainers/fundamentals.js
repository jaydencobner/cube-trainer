"use strict";

const fundamentals = (() => {
  // SVG sticker indices are relative to path3513. In F, R, B, L order,
  // a flipped edge shows the top colour on its side instead of its top.
  const topEdges = [1,5,7,3];
  const sideEdges = [10,13,null,null];
  function flips(id, name, flipped, angles) {
    const views = Array.from({ length: angles }, (_, turn) =>
      topEdges.map((top, i) => flipped.includes((i + turn) % 4) ? sideEdges[i] : top)
        .filter(index => index !== null)
    );
    return { id, name, views };
  }

  // Each view lists the visible top-colour corner stickers for one AUF.
  // Indices are the original SVG path numbers minus 3513.
  const coCases = [
    { id: "sune", name: "Sune", views: [[0,11,12],[6,11,12],[8,11],[2,12]] },
    { id: "antisune", name: "Antisune", views: [[8,9,14],[2,9],[0,14],[6,9,14]] },
    { id: "h", name: "H", views: [[9,11],[12,14]] },
    { id: "pi", name: "Pi", views: [[11],[14],[9,12,14],[9,11,12]] },
    { id: "u", name: "U", views: [[6,8,9,11],[2,8],[0,2],[0,6,12,14]] },
    { id: "t", name: "T", views: [[2,8,9],[0,2,12],[0,6,11],[6,8,14]] },
    { id: "l", name: "L", views: [[0,8,11],[2,6],[0,8,14],[2,6,9,12]] },
  ];

  // Positions and pieces run FR, RB, BL, LF. Piece i has sides i and i+1.
  // Exchanging adjacent pieces puts headlights on the opposite face.
  function permutationCase(id, name, a, b) {
    const pieces = [0,1,2,3];
    [pieces[a], pieces[b]] = [pieces[b], pieces[a]];
    const [fr, rb, , lf] = pieces;
    const views = [0,1,2,3].map(offset =>
      [lf + 1, fr, fr + 1, rb].map(side => (side + offset) % 4)
    );
    return { id, name, views };
  }

  const eo = {
    id: "eo", revision: 1, title: "Edge orientation",
    summary: "Recognise four, adjacent or opposite flipped edges.",
    prompt: "Look at the four edges around the centre. A flipped edge has its top colour on the side.",
    fixed: [4],
    cases: [
      flips("four-flip", "4 flip", [0,1,2,3], 1),
      flips("adj-flip", "adj flip", [0,1], 4),
      flips("opp-flip", "opp flip", [0,2], 2),
    ],
  };
  const co = {
    id: "co", revision: 1, title: "Corner orientation",
    summary: "Recognise the seven twist patterns from two sides.",
    prompt: "Identify the case from the top, front and right faces.",
    fixed: [1,3,4,5,7], preview: [0,2,6,8],
    defaults: ["Sune", "Antisune"], cases: coCases,
  };
  const fullTop = [0,1,2,3,4,5,6,7,8];
  const cp = {
    id: "cp", revision: 1, title: "Corner permutation",
    summary: "Find the headlights or spot a diagonal swap.",
    prompt: "Locate the matching corner pair on the left, front, right or back. Choose diag if there is no pair.",
    fixed: fullTop, sides: [9,11,14,12], legend: "Hidden edges",
    cases: [
      permutationCase("diag", "diag", 0, 2),
      permutationCase("hol", "HoL", 0, 1),
      permutationCase("hof", "HoF", 1, 2),
      permutationCase("hor", "HoR", 2, 3),
      permutationCase("hob", "HoB", 3, 0),
    ],
  };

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
    trainers: [eo, co, cp, {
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
