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

const {pivotChecks,shortBH,mirrorLayer,inverseLayer} = require("../public/trainers/shortcuts.js");
const {read1LLL} = require("../public/trainers/1lll.js");
const trainer = methods.flatMap(m=>m.trainers).find(t=>t.id==="1lll");
const keys = new Set(trainer.cases.map(c=>c.id.slice(3).replaceAll("-","/")));
const families = new Set(), mirrored = new Set(), inverted = new Set(), pivotCodes = new Set();
const patternFamilies = new Set();
const id = s=>engine.identify(s).full;
for (const item of trainer.cases) {
  const state = read1LLL(engine,item.views[0]);
  const a = id(state), b = id(mirrorLayer(state)), c = id(inverseLayer(state)), d = id(mirrorLayer(inverseLayer(state)));
  assert.equal(a,id(mirrorLayer(mirrorLayer(state))));
  assert.equal(a,id(inverseLayer(inverseLayer(state))));
  assert.equal(d,id(inverseLayer(mirrorLayer(state))));
  assert([a,b,c,d].every(k=>keys.has(k)));
  families.add([a,b,c,d].sort()[0]);
  mirrored.add([a,b].sort()[0]);
  inverted.add([a,c].sort()[0]);
  if (state.co.every(x=>!x) && state.eo.every(x=>!x)) patternFamilies.add([a,b,c,d].sort()[0]);
  for (const view of item.views) {
    const r = read1LLL(engine,view);
    const pivot = pivotChecks(view,r.co,collPairs(view,item.family));
    assert.deepEqual(pivot.cp,r.cp);
    assert.notEqual(pivot.code[0],pivot.code[1]);
    pivotCodes.add(pivot.code);
    const edge = shortBH(r.view);
    assert.equal(edge.pattern,r.pattern);
    assert(edge.checks.length<=3);
    const mirror = engine.read(engine.show(mirrorLayer(r)));
    assert.equal(mirror.pattern,[...r.pattern].reverse().join(""));
    assert.equal(id(mirror),b);
    assert.equal(id(inverseLayer(r)),c);
  }
}
assert.equal(pivotCodes.size,6);
assert.deepEqual([patternFamilies.size+1,mirrored.size,inverted.size,families.size],[14,2053,2084,1211]);
console.log("Verified two CP checks, two or three BH checks and 1,211 symmetry families.");

// Every rendered clue (including the given CP and turn) has a unique answer.
const bhd = methods[0].trainers.find(t => t.id === "bhd");
const {deductionAngles} = require("../public/trainers/deductions.js");
const {stickerColours} = require("../public/trainers/catalogue.js");
const clues = new Set();
for (const item of bhd.cases) {
  assert.equal(item.views.length,864);
  for (const view of item.views) {
    const [f,a,b,r,twist,flips,name,turn,source] = view;
    const reading = engine.readNear([[4,a,b],[b,4,a],[a,b,4]][twist],
      flips&1 ? [f,4] : [4,f],flips&2 ? [r,4] : [4,r]);
    assert.equal(reading.pattern,source);
    const row = cases.get(name).rows.find(row => row.sequence[0] === source);
    assert.equal(row.sequence[turn],item.name);
    const target = deductionAngles(name)[turn];
    assert.equal(target,Array.from({length:turn}).reduce(cp=>next[cp],name));
    const paints = stickerColours(bhd,view,"White").map(c=>c?.name);
    assert.deepEqual(paints,stickerColours(bh,reading.view,"White").map(c=>c?.name));
    clues.add([name,turn,...paints].join(","));
  }
}
assert.equal(clues.size,10368);
console.log("Verified all 10,368 BH deduction prompts and their destination patterns.");
