"use strict";

// Case labels and reference orientations checked against SpeedCubeDB /a/3x3/PLL and /COLL.
function advancedLastLayer(bh) {
  // Each row fixes CP. Columns are the BH readings at UF, UFR and UR.
  const columns = "CsC AsA OsO OxO CsA AsC CsO OsC AsO OsA CxO OxC".split(" ");
  const rows = {
    diag: "V V Y Y Y Y Na Nb V V E E",
    HoL: "Aa F Ab T Ga Ja Jb Gd Gb Rb Gc Ra",
    HoR: "Jb Ra Gd Gc Rb Ja T F Gb Ga Aa Ab",
    HoF: "Ja Rb Gb Ga Jb Ra F T Gc Gd Aa Ab",
    HoB: "Ab F Aa T Jb Gc Gb Ja Ra Gd Rb Ga",
    Solved: "- Z H Z Ua Ub Ub Ua Ua Ub Ua Ub",
  };
  const cases = new Map();
  for (const [group, row] of Object.entries(rows)) {
    row.split(" ").forEach((name, i) => {
      if (name === "-") return;
      if (!cases.has(name)) cases.set(name, {id:name.toLowerCase(), name, views:[]});
      const pattern = bh.cases.find(c => c.name === columns[i]);
      // Keep CP in the recorded view even when two subsets share a BH pattern.
      for (const view of pattern.views.filter(v => v.length === 4)) cases.get(name).views.push([...view, group]);
    });
  }
  const pll = {
    id:"pll", revision:1, title:"Last-layer permutation",
    summary:"Identify a PLL using a known corner subset and four BH stickers.",
    prompt:"Choose the corner pattern, then read the four BH stickers. Solved corners give the EPLL cases.",
    groupLabel:"Corner pattern", groups:Object.keys(rows),
    fixed:bh.fixed, sides:bh.sides, cases:[...cases.values()].sort((a,b) => a.name.localeCompare(b.name)),
  };

  // Four triples around FR, RB, BL, LF. Each triple lists U then the two
  // side stickers clockwise. g,o,b,r run around a yellow top (y).
  const corners = {
    AS1: "bry rgy ygo oby",
    AS2: "goy bry yob rgy",
    AS3: "goy rgy yob bry",
    AS4: "goy bry yrg oby",
    AS5: "bry rgy yob goy",
    AS6: "goy rgy ybr oby",
    S1: "ryb gyr oyg yob",
    S2: "byo gyr ryb ygo",
    S3: "ryb byo gyr ygo",
    S4: "gyr byo ryb ygo",
    S5: "ryb gyr byo ygo",
    S6: "byo oyg gyr ybr",
    L1: "rgy ygo byo ybr",
    L2: "bry ygo byo yrg",
    L3: "goy yob gyr ybr",
    L4: "oby yrg ryb ygo",
    L5: "goy yrg byo ybr",
    L6: "bry yob oyg yrg",
    U1: "ygo oby ryb yrg",
    U2: "ygo bry byo yrg",
    U3: "ybr oby gyr ygo",
    U4: "yob rgy oyg ybr",
    U5: "yob bry oyg yrg",
    U6: "ygo rgy ryb yob",
    T1: "ygo byo bry yrg",
    T2: "ybr oyg rgy yob",
    T3: "yrg ryb goy yob",
    T4: "yrg byo bry ygo",
    T5: "ybr gyr oby ygo",
    T6: "yrg ryb oby ygo",
    Pi1: "ryb rgy goy byo",
    Pi2: "gyr oby goy ryb",
    Pi3: "byo goy bry gyr",
    Pi4: "oyg bry rgy byo",
    Pi5: "oyg oby rgy ryb",
    Pi6: "oyg rgy bry byo",
    H1: "goy byo bry gyr",
    H2: "bry oyg rgy byo",
    H3: "oby oyg bry gyr",
    H4: "goy gyr bry byo",
    Adj: "yob ygo ybr yrg",
    Diag: "ybr yob ygo yrg",
  };
  const coll = {
    id:"coll", revision:7, title:"Corners of the last layer",
    summary:"Recognise COLL from two corner comparisons at any angle.",
    prompt:"Find the top colour on each corner. Compare the outer left sticker with its reference on the near corner, then do the same on the right.",
    groupLabel:"Corner orientation", groups:["Sune","Antisune","Pi","H","L","U","T","Oriented"],
    fixed:[1,3,4,5,7], sides:[0,9,2,11,14,8,12,6], format:"corner-pairs-v2",
    cases:Object.entries(corners).map(([name, pattern]) => {
      const group = name === "Adj" || name === "Diag" ? "Oriented" :
        name.startsWith("AS") ? "Antisune" : name.startsWith("S") ? "Sune" : name.slice(0,-1);
      const pieces = pattern.split(" ");
      const unique = new Map();
      for (let shift=0; shift<4; shift++) {
        for (let i=0; i<4; i++) {
          const [fr,rb,bl,lf] = pieces.slice(i).concat(pieces.slice(0,i));
          const stickers = [lf[0],lf[2],fr[0],fr[1],fr[2],rb[0],rb[1],bl[0]];
          const view = stickers.map(c => c === "y" ? 4 : ("gobr".indexOf(c)+shift)%4);
          const refs = collPairs(view, group).flatMap(pair => pair.indices);
          const visible = view.map((value,j) => value === 4 || refs.includes(j) ? value : null);
          unique.set(JSON.stringify(visible),visible);
        }
      }
      return {id:name.toLowerCase(), name, group, views:[...unique.values()]};
    }),
  };
  const generate = typeof module === "undefined" ? buildZBLL : require("./zbll.js").buildZBLL;
  const oll = typeof module === "undefined" ? buildOLL(fundamentals) : require("./oll.js").buildOLL(require("./fundamentals.js"));
  const engine = typeof module === "undefined" ? createLastLayer : require("./last-layer.js").createLastLayer;
  const makeCP = typeof module === "undefined" ? buildOLLCP : require("./ollcp.js");
  const codes = typeof module === "undefined" ? ollCodes : require("./oll.js").ollCodes;
  const reader = engine(coll,bh,collPairs);
  const ollcp = makeCP(oll,coll,reader,codes());
  const zbll = generate(corners,coll,collPairs);
  const makeFull = typeof module === "undefined" ? build1LLL : require("./1lll.js").build1LLL;
  const full = makeFull(reader,ollcp,zbll,bh);
  return {id:"advanced", title:"Advanced last layer", trainers:[pll,coll,zbll,oll,ollcp,full]};
}

// Indices refer to the eight entries in a COLL view.
function collPairs(view, group) {
  if (group === "Oriented") return [
    {label:"Front pair", indices:[1,3]}, {label:"Right pair", indices:[4,6]}
  ];
  if (group === "L") {
    // The diagonal on top is fixed by CO. The visible side markers
    // determine which end of the diagonal is used again.
    const [other, shared, side] = view[2] === 4
      ? (view[1] === 4 ? [0,5,3] : [5,0,4])
      : (view[4] === 4 ? [2,7,6] : [2,7,1]);
    return [
      {label:"First look", indices:[other,shared]},
      {label:"Second look", indices:[shared,side]},
    ];
  }
  if (group === "T" || group === "U") {
    // Same two top corners for both families. The second look uses the
    // nearer of these and the side sticker across the adjacent edge.
    const [other, shared, side] = view[0] === 4
      ? (view[7] === 4 ? [5,2,1] : [7,5,3])
      : (view[7] === 4 ? [0,2,6] : [7,0,4]);
    return [
      {label:"First look", indices:[other,shared]},
      {label:"Second look", indices:[shared,side]},
    ];
  }
  if (group === "Pi" || group === "H") {
    // Top pairs along right, front, left and back, in diagram order.
    // Pi uses the number of markers. H starts directly above the markers.
    const three = group === "Pi" && view[1] === 4;
    const front = group === "H" ? view[4] === 4 : view[3] === 4;
    const [first, second] = three
      ? (front ? [[7,5],[0,2]] : [[0,7],[2,5]])
      : (front ? [[2,5],[0,7]] : [[0,2],[7,5]]);
    return [{label:"First look", indices:first}, {label:"Second look", indices:second}];
  }
  if (group === "Sune" || group === "Antisune") {
    // Reflect across the vertical axis of the drawing, including the
    // oriented corner used to select the row. Each row is [top, shared, side].
    const mirror = [5,6,2,4,3,0,1,7];
    const index = i => group === "Antisune" ? mirror[i] : i;
    const rows = {0:[7,5,4], 7:[5,2,1], 5:[0,2,6], 2:[7,0,3]};
    const up = [0,7,5,2].find(i => view[index(i)] === 4);
    const [top, shared, side] = rows[up].map(index);
    return [
      {label:"First look", indices:[top,shared]},
      {label:"Second look", indices:[shared,side]},
    ];
  }
  throw new Error("Unknown COLL group " + group);
}

function subsetTrainer(trainer, group) {
  if (!trainer.groups) return trainer;
  if (!trainer.groups.includes(group)) group = trainer.groups[0];
  const cases = trainer.id === "pll" ? trainer.cases.map(item => ({
    ...item, views:item.views.filter(view => view[4] === group)
  })).filter(item => item.views.length) : trainer.cases.filter(item => item.group === group);
  const prompt = trainer.id === "oll" ? trainer.prompt : group === "Oriented" ? "Use CP recognition from Fundamentals. Choose Adj for any headlights case and Diag for a diagonal swap." :
    group === "H" ? "Compare the two top corners above the matching side stickers, then the opposite pair." :
    group === "Pi" ? "Use the side stickers to find the angle. Compare one pair of top corners, then the opposite pair." :
    ["Sune","Antisune","T","U","L"].includes(group) ? "Compare the two reference stickers on top first. Then compare the shared top sticker with the side sticker." : trainer.prompt;
  return {...trainer, group, cases, prompt, question:group + " · Which " + trainer.id.toUpperCase() + " case?"};
}

if (typeof module !== "undefined") module.exports = {advancedLastLayer, subsetTrainer, collPairs};
