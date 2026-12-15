"use strict";
const assert = require("node:assert/strict");
const {methods} = require("../public/trainers/catalogue.js");
const {collPairs} = require("../public/trainers/advanced.js");
const {createLastLayer} = require("../public/trainers/last-layer.js");
const [,coll,zb] = methods[1].trainers;
const engine = createLastLayer(coll,methods[0].trainers.find(t => t.id === "bh"),collPairs);

function permutations(xs) {
  if (!xs.length) return [[]];
  return xs.flatMap(x => permutations(xs.filter(y=>y!==x)).map(rest => [x,...rest]));
}
function orientations(base) {
  return Array.from({length:base**3},(_,i) => {
    const [a,b,c] = i.toString(base).padStart(3,"0").split("").map(Number);
    return [a,b,c,(3*base-a-b-c)%base];
  });
}
function sign(p) {
  // Sign of the Vandermonde product, independent of the decoder.
  return Math.sign(p.reduce((n,x,i) => p.slice(i+1).reduce((s,y)=>s*(y-x),n),1));
}
const perms = permutations([0,1,2,3]);
const twists = orientations(3), flips = orientations(2);
const oll = new Set(), ollcp = new Set(), full = new Set(), readings = new Map();
const namesOnly = new Map();
let states = 0;
for (const cp of perms) for (const ep of perms) {
  if (sign(cp) !== sign(ep)) continue;
  for (const co of twists) for (const eo of flips) {
    const state = {co,cp,eo,ep};
    const visible = engine.show(state);
    const result = engine.read(visible);
    const normalise = p => p.map(x => (x+4-cp[0])%4);
    assert.deepEqual(result.co,co);
    assert.deepEqual(result.eo,eo);
    assert.deepEqual(result.cp,normalise(cp));
    assert.deepEqual(result.ep,normalise(ep));
    const ids = result.ids;
    assert.deepEqual(ids,engine.identify(state));
    const pair = ids.ollcp + "/" + result.pattern;
    if (!namesOnly.has(pair)) namesOnly.set(pair,new Set());
    namesOnly.get(pair).add(ids.full);
    oll.add(ids.oll);
    ollcp.add(ids.ollcp);
    full.add(ids.full);
    const key = [result.co,result.cp,result.eo,result.pattern].join();
    if (readings.has(key)) assert.equal(readings.get(key),ids.full);
    readings.set(key,ids.full);
    states++;
  }
}
console.log({states,oll:oll.size,ollcp:ollcp.size,full:full.size,readings:readings.size});
assert.equal(states,62208);
assert.equal(readings.size,15552);
assert.equal(oll.size,58);
assert.equal(full.size,3916);
assert.equal(ollcp.size,332);
const ambiguous = [...namesOnly.values()].filter(s => s.size>1).length;
console.log("Ambiguous OLLCP + BH pairs without angle:",ambiguous);
assert(ambiguous>0);

// Independent check using the existing reference diagrams. The reader
// gets neither the COLL label nor the stored angle as input.
const ids = new Set();
for (const item of zb.cases) {
  const examples = new Set();
  for (const view of item.views) {
    const reading = engine.readZBLL(view.slice(0,10));
    assert.equal(reading.coll,item.group);
    examples.add(reading.ids.full);
  }
  assert.equal(examples.size,1,item.name);
  ids.add([...examples][0]);
}
assert.equal(ids.size,493);

// Project the engine's visible stickers onto the OLL top colour mask.
const ollTrainer = methods[1].trainers.find(t => t.id === "oll");
const lookup = new Map();
for (const co of twists) for (const eo of flips) {
  const state = {co,eo,cp:[0,1,2,3],ep:[0,1,2,3]};
  const {v,top,side} = engine.show(state);
  const mask = [...coll.sides,1,5,7,3,10,13].filter((_,i) => [...v,...top,...side][i] === 4);
  lookup.set(mask.sort((a,b)=>a-b).join(),engine.identify(state).oll);
}
assert.equal(lookup.size,216);
lookup.delete("0,1,2,3,5,6,7,8");
assert.equal(ollTrainer.cases.length,57);
const ollKeys = new Set();
for (const item of ollTrainer.cases) {
  const keys = new Set();
  for (const view of item.views) {
    assert(lookup.has(view.join()),item.name);
    keys.add(lookup.get(view.join()));
    lookup.delete(view.join());
  }
  assert.equal(keys.size,1);
  ollKeys.add([...keys][0]);
}
assert.equal(lookup.size,0);
assert.equal(ollKeys.size,57);

// Decode only the painted stickers, including hidden back/left flips.
const {stickerColours,cubePalette} = require("../public/trainers/catalogue.js");
const oc = methods[1].trainers.find(t => t.id === "ollcp");
assert.equal(oc.groups.length,58);
assert.equal(oc.cases.length,331);
assert.equal(new Set(oc.cases.map(c=>c.id)).size,331);
const ocKeys = new Set(), images = new Set();
for (const item of oc.cases) {
  const keys = new Set();
  const parent = ollTrainer.cases.find(c=>c.name === item.group);
  for (const view of item.views) {
    const paint = stickerColours(oc,view,"Yellow");
    const face = i => paint[i]?.name === "Yellow" ? 4 : paint[i] ?
      cubePalette.rings.Yellow.indexOf(cubePalette.colours.indexOf(paint[i])) : null;
    const decoded = engine.readOLLCP({v:coll.sides.map(face),top:[1,5,7,3].map(face)});
    const mask = paint.flatMap((p,i) => i!==4 && p?.name==="Yellow" ? [i] : []);
    if (parent) assert(parent.views.some(v=>v.join()===mask.join()),item.name);
    else assert.deepEqual(mask,[0,1,2,3,5,6,7,8]);
    keys.add(engine.identify(decoded).ollcp);
    images.add(paint.map(p=>p?.name).join());
  }
  assert.equal(keys.size,1,item.name);
  ocKeys.add([...keys][0]);
}
assert.equal(ocKeys.size,331);
assert.equal(images.size,5180);

// Check every rendered 1LLL view against its OLLCP and BH projections.
const {read1LLL} = require("../public/trainers/1lll.js");
const one = methods[1].trainers.find(t => t.id === "1lll");
const bh = methods[0].trainers.find(t => t.id === "bh");
const parents = new Map(oc.cases.map(c => [c.name,new Set(c.views.map(v=>v.join()))]));
const known = new Map(zb.cases.map(c => [engine.readZBLL(c.views[0]).ids.full,c.id]));
assert.equal(one.groups.length,332);
assert.equal(one.cases.length,3915);
assert.equal(new Set(one.cases.map(c=>c.name)).size,3915);
const seen = new Set();
full.delete("0000/0000/0123/0123");
for (const item of one.cases) {
  const key = item.id.slice(3).replaceAll("-","/");
  assert(full.delete(key),item.name);
  assert.equal(item.zbId,known.get(key));
  let first;
  for (const [index,view] of item.views.entries()) {
    const r = read1LLL(engine,view);
    assert.equal(r.ids.full,key);
    if (!index) first = r;
    if (index<4) for (const k of ["eo","co"])
      assert.deepEqual(r[k],first[k].slice(index).concat(first[k].slice(0,index)));
    const refs = collPairs(view,item.family).flatMap(p=>p.indices);
    const cv = view.map((x,i)=>i>=8 || x===4 || refs.includes(i) ? x : null).slice(0,12);
    if (item.group !== "OLLCP skip") assert(parents.get(item.group).has(cv.join()),item.name);
    const paint = stickerColours(one,view,"Yellow");
    const step = stickerColours(oc,cv,"Yellow"), near = stickerColours(bh,r.view,"Yellow");
    for (let i=0;i<15;i++) {
      if (step[i]) assert.equal(paint[i],step[i]);
      if (near[i]) assert.equal(paint[i],near[i]);
      assert.equal(paint[i],near[i] ?? step[i]);
    }
    seen.add(paint.map(c=>c?.name).join());
  }
}
assert.equal(full.size,0);
assert.equal(seen.size,62204);
