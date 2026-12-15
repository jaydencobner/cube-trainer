"use strict";

// All decisions use only stickers that the drill actually reveals.
const relation = (a,b) => a === b ? "CORRECT" : Math.abs(a-b) === 2 ? "OPP" : "ADJ";
const key = "CORRECT = same colour. OPP = opposite colours (red/orange, blue/green or white/yellow). ADJ = any other pair. Read front first, then right.";

const lessons = {
  aoc: {
    lead: "Start with the two coloured stickers on one face. Do they match?",
    cue: "Same → CORRECT. Opposites → OPP. Everything else → ADJ.",
    rows: [
      ["CORRECT","Two stickers of the same colour."],
      ["OPP","White and yellow, red and orange, or blue and green."],
      ["ADJ","Two different colours that sit next to each other on a solved cube."],
    ],
    read(view, top) {
      const [a,b] = view.filter(i => i !== null);
      const names = [a,b].map(i => cubePalette.colours[cubePalette.rings[top][i]].name);
      const result = relation(a,b);
      const reason = {
        ADJ: "are neighbours on the cube.",
        OPP: "are opposite each other on the cube.",
        CORRECT: "match.",
      };
      return [result, names.join(" and ") + " " + reason[result]];
    },
  },
  eo: {
    lead: "Ignore the corners. Look for gaps in the cross around the centre. Each edge missing the top colour is flipped.",
    cue: "No arms, an elbow, or a line.",
    rows: [
      ["4 flip","Only the centre shows the top colour."],
      ["adj flip","Two arms meet at a right angle. The two gaps also touch."],
      ["opp flip","Two arms form a straight line. The gaps are opposite."],
    ],
    read(view) {
      const arms = view.filter(i => [1,3,5,7].includes(i));
      if (!arms.length) return ["4 flip","There are no arms on top. All four edges are flipped."];
      return arms[0]+arms[1] === 8
        ? ["opp flip","The two visible arms line up through the centre."]
        : ["adj flip","The two visible arms make an elbow."];
    },
  },
  co: {
    lead: "How many corners face up?",
    cue: "Count the corners that match the centre. Ignore the cross.",
    read(view) {
      const top = view.filter(i => i < 9);
      const side = view.length-top.length;
      if (!top.length) return side === 2
        ? ["H","No top corners. The two visible stickers form one pair."]
        : ["Pi","No top corners. One face shows a single sticker."];
      if (top.length === 1) {
        const pos = [11,12,9,14].find(i => view.includes(i));
        const face = pos === 11 || pos === 9 ? "front" : "right";
        const right = pos === 11 || pos === 12;
        return [right ? "Sune" : "Antisune",
          "One corner faces up. On the " + face + " face, the top colour is at the " +
          (right ? "right end → Sune." : "left end → Antisune.")];
      }
      if (top[0]+top[1] === 8) return ["L","The two top corners are diagonally opposite."];
      return side === 1 ? ["T","Adjacent top corners and one visible side sticker."]
        : ["U","Adjacent top corners and " + (side ? "a visible pair." : "no visible side stickers.")];
    },
  },
  cp: {
    lead: "Where do you see an ADJ pair?",
    cue: "Compare the two pink positions on each face separately. Ignore the edge between them.",
    read([a,b,c,d]) {
      const front = relation(a,b), right = relation(c,d);
      if (front === "CORRECT" && right === "CORRECT")
        return ["Solved","Both pairs match. The corners are already solved relative to each other."];
      if (front === "ADJ") return right === "CORRECT"
        ? ["HoR","Front is ADJ. The right pair matches, so the headlights are on the right."]
        : ["HoL","Front is ADJ. The right pair is OPP, so the headlights are across from it on the left."];
      if (right === "ADJ") return front === "CORRECT"
        ? ["HoF","Right is ADJ. The front pair matches, so the headlights are on the front."]
        : ["HoB","Right is ADJ. The front pair is OPP, so the headlights are across from it on the back."];
      return ["diag","Neither pair is ADJ. Both are OPP, so there are no headlights."];
    },
  },
  ep: {
    lead: "Compare the front edge FU with FUR, then the right edge RU with RUF. " + key,
    cue: "For Ua, follow CORRECT → ADJ → OPP → CORRECT. Ub goes backwards. If both pairs are ADJ, check which edges match the corner sticker on the other face.",
    rows: [
      ["H","OPP · OPP","Both edges are opposite their corners."],
      ["Ua","CORRECT · ADJ / ADJ · OPP / OPP · CORRECT","Forward cycle"],
      ["Ub","ADJ · CORRECT / OPP · ADJ / CORRECT · OPP","Reverse cycle"],
      ["Ua","ADJ · ADJ","Only FU matches RUF."],
      ["Ub","ADJ · ADJ","Only RU matches FUR."],
      ["Z","ADJ · ADJ","Both cross-matches or neither."],
    ],
  },
};

function recognise(id, view, colour) {
  const lesson = lessons[id];
  if (lesson.read) return lesson.read(view, colour);
  // EP stores FU, FUR, RUF, RU.
  const [a,b,c,d] = view;
  const front = relation(a,b), right = relation(c,d);
  const pattern = front + " · " + right;
  const names = view.map(i => cubePalette.colours[cubePalette.rings[colour][i]].name);
  const [l,f,r,h] = names;
  const pairs = [l,f,h,r];
  const why = "Front " + pairs.slice(0,2).join("/") + " = " + front +
    ". Right " + pairs.slice(2).join("/") + " = " + right + ". ";
  if (id === "ep" && pattern === "ADJ · ADJ") {
    const leftMatch = a === c, rightMatch = d === b;
    if (leftMatch === rightMatch) return ["Z",why + (leftMatch ? "Both edges cross-match." : "Neither edge cross-matches.")];
    return leftMatch ? ["Ua",why + "Only FU matches RUF."] : ["Ub",why + "Only RU matches FUR."];
  }
  const row = lesson.rows.find(row => row[1].split(" / ").includes(pattern));
  return [row[0], why + row[2] + "."];
}
