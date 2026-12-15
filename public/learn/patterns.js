"use strict";

// All decisions use only stickers that the drill actually reveals.
const relation = (a,b) => a === b ? "CORRECT" : Math.abs(a-b) === 2 ? "OPP" : "ADJ";
const key = "CORRECT = same colour. OPP = opposite colours (red/orange, blue/green or white/yellow). ADJ = any other pair. Read front first, then right.";

const lessons = {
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
    lead: "Count the corners showing the top colour on U. Ignore the cross. On the sides, count only stickers of that same colour.",
    cue: "Zero corners → H or Pi. One → Sune or Antisune. Two → L, U or T.",
    rows: [
      ["H","0 on top. A pair on one visible face and none on the other."],
      ["Pi","0 on top. One visible face has a single sticker, even if the other has a pair."],
      ["Sune","1 on top. Look for FUR or RUB, the right end of each face viewed straight on."],
      ["Antisune","1 on top. Look for FUL or RUF, the left end of each face viewed straight on."],
      ["L","2 on top, diagonally opposite. Stop here."],
      ["U","2 adjacent on top. The side stickers appear together or both are hidden."],
      ["T","2 adjacent on top. Exactly one side sticker is visible."],
    ],
    read(view) {
      const top = view.filter(i => i < 9);
      const side = view.length-top.length;
      if (!top.length) return side === 2
        ? ["H","No top corners. The two visible stickers form one pair."]
        : ["Pi","No top corners. One face shows a single sticker."];
      if (top.length === 1) {
        const pos = [11,12,9,14].find(i => view.includes(i));
        const name = {11:"FUR",12:"RUB",9:"FUL",14:"RUF"}[pos];
        return [pos === 11 || pos === 12 ? "Sune" : "Antisune", "One top corner. The top colour appears at " + name + "."];
      }
      if (top[0]+top[1] === 8) return ["L","The two top corners are diagonally opposite."];
      return side === 1 ? ["T","Adjacent top corners and one visible side sticker."]
        : ["U","Adjacent top corners and " + (side ? "a visible pair." : "no visible side stickers.")];
    },
  },
  cp: {
    lead: "Compare FUR with FUL (the two front corners), then RUF with RUB (the two right corners). A matching pair is headlights. " + key,
    cue: "If one face is CORRECT, that’s the answer. Otherwise an OPP pair points to headlights across the cube. Two OPP pairs mean diag.",
    rows: [
      ["HoF","CORRECT · ADJ","Headlights on front"],
      ["HoR","ADJ · CORRECT","Headlights on right"],
      ["HoB","OPP · ADJ","Across from front → back"],
      ["HoL","ADJ · OPP","Across from right → left"],
      ["diag","OPP · OPP","No headlights"],
    ],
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
  if (lesson.read) return lesson.read(view);
  // CP stores FUL, FUR, RUF, RUB. EP stores FU, FUR, RUF, RU.
  const [a,b,c,d] = view;
  const front = relation(a,b), right = relation(c,d);
  const pattern = front + " · " + right;
  const names = view.map(i => cubePalette.colours[cubePalette.rings[colour][i]].name);
  const [l,f,r,h] = names;
  const pairs = id === "cp" ? [f,l,r,h] : [l,f,h,r];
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
