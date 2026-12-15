"use strict";

// Numbering and starting angles from https://speedcubedb.com/a/3x3/ZBLLT
// and the corresponding U, L, Pi, H, S, AS and PLL sets. Grouped by the
// actual corner pattern in advanced.js. Digits are home faces of F,R,B,L
// edges in the same colour frame as the corners.
const zbSets = {
  S2: series("S", 1, 0, "0231 2130 1203 1320 0123 2301 1032 3210 0312 3102 3021 2013"),
  S4: series("S", 13, 0, "3120 1023 0132 0213 3012 1230 0321 2103 3201 2031 2310 1302"),
  S5: series("S", 25, 0, "1302 3201 2310 2031 1230 3012 2103 0321 1023 0213 0132 3120"),
  S3: series("S", 37, 0, "0231 2130 1203 1320 0123 2301 1032 3210 0312 3102 3021 2013"),
  S6: series("S", 49, 0, "0231 2130 1203 1320 0123 2301 1032 3210 0312 3102 3021 2013"),
  S1: series("S", 61, 0, "1320 0312 2013 2130 1203 3102 0231 3021 1032 3210 0123 2301"),
  AS2: series("AS", 1, 0, "3120 1023 0132 0213 3012 1230 0321 2103 3201 2031 2310 1302"),
  AS4: series("AS", 13, 0, "0231 2130 1203 1320 0123 2301 1032 3210 0312 3102 3021 2013"),
  AS5: series("AS", 25, 0, "1302 3201 2310 2031 1230 3012 2103 0321 1023 0213 0132 3120"),
  AS3: series("AS", 37, 0, "2013 0312 3021 3102 2301 0123 3210 1032 2130 1320 1203 0231"),
  AS6: series("AS", 49, 0, "3120 1023 0132 0213 3012 1230 0321 2103 3201 2031 2310 1302"),
  AS1: series("AS", 61, 0, "1320 0312 2013 2130 1203 3102 0231 3021 1032 3210 0123 2301"),
  Pi3: series("Pi", 1, 0, "0132 3120 0213 1023 3012 1230 2103 0321 1302 3201 2031 2310"),
  Pi5: series("Pi", 13, 0, "0132 3120 0213 1023 3012 1230 2103 0321 1302 3201 2031 2310"),
  Pi2: series("Pi", 25, 0, "3021 2013 3102 0312 2301 0123 1032 3210 0231 2130 1320 1203"),
  Pi4: series("Pi", 37, 0, "1203 0231 1320 2130 0123 2301 3210 1032 2013 0312 3102 3021"),
  Pi6: series("Pi", 49, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  Pi1: series("Pi", 61, 0, "2130 2013 3021 0231 1320 0312 1203 3102 3210 1032 0123 2301"),
  H2: series("H", 1, 2, "0213 0132 1023 3120 3012 1230 0321 2103 2310 1302 3201 2031"),
  H3: series("H", 13, 0, "0213 0132 1023 3120 3012 1230 0321 2103 2310 1302 3201 2031"),
  H4: series("H", 25, 0, "1023 0213 3012 1230 0321 2103 2310 1302"),
  H1: series("H", 33, 0, "0312 1320 3102 1203 3210 1032 2301 0123"),
  L2: series("L", 1, 0, "3102 3021 0312 2013 2301 0123 3210 1032 1203 0231 2130 1320"),
  L4: series("L", 13, 0, "1320 1203 2130 0231 0123 2301 1032 3210 3021 2013 0312 3102"),
  L5: series("L", 25, 0, "3102 3021 0312 2013 2301 0123 3210 1032 1203 0231 2130 1320"),
  L3: series("L", 37, 0, "0213 0132 1023 3120 3012 1230 0321 2103 2310 1302 3201 2031"),
  L6: series("L", 49, 0, "2031 2310 3201 1302 1230 3012 2103 0321 0132 3120 1023 0213"),
  L1: series("L", 61, 0, "1302 0132 0213 2310 3201 3120 2031 1023 2103 0321 1230 3012"),
  U3: series("U", 1, 0, "1203 0231 1320 2130 0123 2301 3210 1032 2013 0312 3102 3021"),
  U5: series("U", 13, 0, "1203 0231 1320 2130 0123 2301 3210 1032 2013 0312 3102 3021"),
  U2: series("U", 25, 0, "0132 3120 0213 1023 3012 1230 2103 0321 1302 3201 2031 2310"),
  U4: series("U", 37, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  U6: series("U", 49, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  U1: series("U", 61, 0, "0312 0231 1203 2013 3102 2130 3021 1320 1032 3210 2301 0123"),
  T3: series("T", 1, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  T5: series("T", 13, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  T2: series("T", 25, 0, "2310 1302 2031 3201 1230 3012 0321 2103 3120 1023 0213 0132"),
  T4: series("T", 37, 0, "0132 3120 0213 1023 3012 1230 2103 0321 1302 3201 2031 2310"),
  T6: series("T", 49, 0, "1203 0231 1320 2130 0123 2301 3210 1032 2013 0312 3102 3021"),
  T1: series("T", 61, 0, "0312 0231 1203 2013 3102 2130 3021 1320 1032 3210 2301 0123"),
  Adj: [["Aa",1,"2301"], ["Ab",2,"1230"], ["F",3,"3210"], ["Ga",0,"1302"], ["Gb",0,"2031"], ["Gc",0,"2310"], ["Gd",0,"3201"], ["Ja",2,"1302"], ["Jb",0,"1023"], ["Ra",3,"2013"], ["Rb",3,"0312"], ["T",0,"0321"]],
  Diag: [["E",0,"3012"], ["Na",0,"2103"], ["Nb",0,"0321"], ["V",0,"0213"], ["Y",0,"0132"]],
  Solved: [["H",0,"2301"], ["Ua",0,"0231"], ["Ub",0,"0312"], ["Z",0,"1032"]],
};

function series(prefix, start, angle, edges) {
  return edges.split(" ").map((edge,i) => [prefix + " " + (start+i), angle, edge]);
}

function buildZBLL(corners, coll, pairs) {
  const groups = [...coll.cases.map(c => c.name), "Solved"];
  const cases = [];
  for (const group of groups) {
    const family = coll.cases.find(c => c.name === group)?.group ?? "Oriented";
    const pieces = (group === "Solved" ? "ygo yob ybr yrg" : corners[group]).split(" ");
    for (const [name,start,edges] of zbSets[group]) {
      const views = [];
      for (let shift=0; shift<4; shift++) for (let angle=0; angle<4; angle++) {
        const i = (start+angle)%4;
        const [fr,rb,bl,lf] = pieces.slice(i).concat(pieces.slice(0,i));
        const v = [lf[0],lf[2],fr[0],fr[1],fr[2],rb[0],rb[1],bl[0]]
          .map(c => c === "y" ? 4 : ("gobr".indexOf(c)+shift)%4);
        // Reveal the union of the COLL references and the near BH corner.
        const refs = pairs(v,family).flatMap(pair => pair.indices);
        const view = v.map((x,j) => x===4 || (j>=2 && j<=4) || refs.includes(j) ? x : null);
        const edge = n => (Number(edges[n%4])+shift)%4;
        views.push([...view,edge(angle),edge(angle+1),angle]);
      }
      cases.push({id:name.toLowerCase().replace(" ","-"), name, group, family, views});
    }
  }
  return {id:"zbll", title:"Two-sided ZBLL", revision:1,
    summary:"Recognise ZBLL from COLL and the near BH pattern.",
    prompt:"Identify the corners, then read the front and right edges against the near corner.",
    groupLabel:"COLL subset", groups, cases, fixed:coll.fixed,
    sides:[...coll.sides,10,13], format:coll.format};
}

function zbBH(view) {
  const twist = view.slice(2,5).indexOf(4);
  return [view[8],view[2+(twist+1)%3],view[2+(twist+2)%3],view[9],twist];
}

if (typeof module !== "undefined") module.exports = {buildZBLL,zbBH};
