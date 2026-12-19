"use strict";

// All decisions use only stickers that the drill actually reveals.
const relation = (a,b) => a === b ? "CORRECT" : Math.abs(a-b) === 2 ? "OPP" : "ADJ";
const lessons = {
  aoc: {
    lead: "Compare the colours inside the pink outlines. Do they match?",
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
    lead: "Compare the front pair, then the right pair",
    cue: "Compare the two pink positions on each face separately. Ignore the edge between them.",
    read([a,b,c,d]) {
      const front = relation(a,b), right = relation(c,d);
      if (front === "CORRECT" && right === "CORRECT")
        return ["Solved","CC means all four pairs match. The corners are solved."];
      if (front === "ADJ") return right === "CORRECT"
        ? ["HoR","Front and back are ADJ. The right pair matches, so the headlights are on the right."]
        : ["HoL","Front and back are ADJ. The right pair is OPP, so the headlights are across from it on the left."];
      if (right === "ADJ") return front === "CORRECT"
        ? ["HoF","Right and left are ADJ. The front pair matches, so the headlights are on the front."]
        : ["HoB","Right and left are ADJ. The front pair is OPP, so the headlights are across from it on the back."];
      return ["diag","OO means all four pairs are OPP. The swap is diagonal."];
    },
  },
  bh: {
    lead: "Follow the two pink pairs. Always start with the front edge.",
    cue: "C = same, O = opposite, A = adjacent. Read straight (s) unless both pairs are A.",
    read: readBH,
  },
};

let fullCases;
function recognise(id, view, colour) {
  if (id === "4lll") {
    const [stage,...stickers] = view;
    if (stage === "bh") {
      const [code,reason] = readBH(stickers);
      const id = code.toLowerCase();
      const pattern = caseNicknames["4lll"]?.["bh-"+id] || caseNicknames.bh?.[id] || bhGuideNames[code];
      return ["BH · "+code,reason.replace(code,()=>pattern)];
    }
    const [name,reason] = recognise(stage,stickers,colour);
    return [stage.toUpperCase()+" · "+name,reason];
  }
  if (id === "bhd") {
    const row = bhSequence(view);
    return [row.sequence[view[7]], row.sequence.join(" → ")];
  }
  if (id === "1lll") {
    const reading = read1LLL(lastLayer,view);
    fullCases ??= new Map(zbTrainers["1lll"].cases.map(c => [c.id,c]));
    const item = fullCases.get("ll-"+reading.ids.full.replaceAll("/","-"));
    const {corner,detail,pattern} = fullReading(item,view,reading);
    return [item.name,corner + " (" + detail + ") · BH · " + pattern];
  }
  if (lessons[id]) return lessons[id].read(view, colour);
  const trainer = methods.flatMap(m => m.trainers).find(t => t.id === id);
  const item = trainer.cases.find(c => c.views.some(v => v.join() === view.join()));
  if (id === "ollcp") {
    const {corners,edges,position} = ollcpReading(item,view);
    return [item.name,[corners,position,edges].join(" · ")];
  }
  if (id === "oll") {
    const {corners,edges,position} = ollReading(item,view);
    return [item.name,[corners,edges,position].join(" · ")];
  }
  if (id === "zbll") {
    const {corner,detail,pattern} = zbReading(item,view);
    return [item.name, "COLL " + corner + " · " + detail + " · BH " + pattern];
  }
  const group = item.group ?? view[4];
  return [item.name, subsetLesson(subsetTrainer(trainer,group)).read(view,colour)[1]];
}
