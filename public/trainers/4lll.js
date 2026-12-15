"use strict";

const fourLLL = (() => {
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

  // Edges at F, R, B, L by home face. Rotate the whole pattern, then
  // vary the side colours independently. Only UF, UFR (both sides), UR show.
  function edgeCase(id, name, edges, angles) {
    const views = [];
    for (let front = 0; front < angles; front++) {
      const right = (front + 1) % 4;
      for (let offset = 0; offset < 4; offset++) {
        views.push([edges[front], front, right, edges[right]].map(i => (i + offset) % 4));
      }
    }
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
  const ep = {
    id: "ep", revision: 1, title: "Edge permutation",
    summary: "Identify H, Z, Ua and Ub from four BH recognition stickers.",
    prompt: "Compare the front and right edges with the two stickers on the corner between them.",
    fixed: fullTop, sides: [10,11,14,13],
    cases: [
      edgeCase("h", "H",  [2,3,0,1], 1),
      edgeCase("z", "Z",  [1,0,3,2], 2),
      // With back solved, Ua moves the edge at F to R, R to L, and L to F. Ub reverses that cycle.
      edgeCase("ua", "Ua", [1,3,2,0], 4),
      edgeCase("ub", "Ub", [3,0,2,1], 4),
    ],
  };
  return { id: "4lll", title: "4LLL", trainers: [eo, co, cp, ep] };
})();

if (typeof module !== "undefined") module.exports = fourLLL;
