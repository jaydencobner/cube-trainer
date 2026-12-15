"use strict";
const assert = require("node:assert/strict");
const {methods} = require("../public/trainers/catalogue.js");
const {collPairs} = require("../public/trainers/advanced.js");
const {createLastLayer} = require("../public/trainers/last-layer.js");
const {cornerChecks,deductionTable} = require("../public/trainers/deductions.js");
const {bh,coll,pll} = Object.fromEntries(methods.flatMap(m=>m.trainers).map(t=>[t.id,t]));
const engine = createLastLayer(coll,bh,collPairs);
const cases = deductionTable(bh,pll), patterns = new Set(), views = new Map();
let count=0;
for (let n=0;n<27;n++) {
  const co = Array.from(n.toString(3).padStart(3,"0"),Number);
  co.push((9-co[0]-co[1]-co[2])%3);
  for (const {cp,rows} of cases.values()) {
    const v = engine.showOLLCP({co,cp,eo:[0,0,0,0]}).slice(0,8);
    const name = engine.readOLLCP({v,top:[]}).coll;
    const family = coll.cases.find(c=>c.name===name)?.group ?? "Oriented";
    const {code,checks} = cornerChecks(v,family,collPairs);
    assert(checks.flat().every(i=>v[i]!=null && v[i]!==4));
    const key = v.map(x=>Number(x===4)).join("")+code;
    if (views.has(key)) assert.deepEqual(views.get(key),cp);
    views.set(key,cp);
    for (let mask=0;mask<8;mask++) {
      const eo = Array.from(mask.toString(2).padStart(3,"0"),Number);
      eo.push(eo[0]^eo[1]^eo[2]);
      for (const {sequence,ep,pll:perm} of rows) {
        const expected = engine.combine({co,cp,eo},sequence[0]);
        assert.deepEqual(expected.ep,ep);
        for (let i=0;i<4;i++) {
          const rotate = a=>a.slice(i).concat(a.slice(0,i));
          const input = engine.show({co:rotate(co),eo:rotate(eo),cp:rotate(cp),ep:rotate(ep)});
          assert.equal(engine.read(input).pattern,sequence[i]);
        }
        patterns.add(perm);
        count++;
      }
    }
  }
}
assert.equal(count,15552);
assert.equal(views.size,162);
assert.equal(patterns.size,22);
console.log("Verified all 162 corner readings and 15,552 angle-specific deductions.");

// A quarter turn changes the headlight location but preserves the PLL.
const next = {Solved:"Solved",diag:"diag",HoF:"HoL",HoL:"HoB",HoB:"HoR",HoR:"HoF"};
for (const [name,{rows}] of cases) for (const row of rows) {
  const rotated = cases.get(next[name]).rows.find(r=>r.sequence[0]===row.sequence[1]);
  assert.equal(rotated.pll,row.pll);
  assert.deepEqual(rotated.sequence,[...row.sequence.slice(1),row.sequence[0]]);
}
