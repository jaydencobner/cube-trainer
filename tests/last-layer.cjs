"use strict";
const assert = require("node:assert/strict");
const {methods} = require("../public/trainers/catalogue.js");
const {collPairs} = require("../public/trainers/advanced.js");
const {createLastLayer} = require("../public/trainers/last-layer.js");
const [,coll,zb] = methods[2].trainers;
const engine = createLastLayer(coll,methods[1].trainers[1],collPairs);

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
