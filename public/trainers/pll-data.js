"use strict";

// Shared by BH deductions, 4LLL and the archived PLL catalogue.
function buildPLL(bh) {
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
  return {
    id:"pll", revision:1, title:"Last-layer permutation",
    summary:"Identify a PLL using a known corner subset and four BH stickers.",
    prompt:"Choose the corner pattern, then read the four BH stickers. Solved corners give the EPLL cases.",
    groupLabel:"Corner pattern", groups:Object.keys(rows),
    fixed:bh.fixed, sides:bh.sides, cases:[...cases.values()].sort((a,b) => a.name.localeCompare(b.name)),
  };
}

if (typeof module !== "undefined") module.exports = buildPLL;
