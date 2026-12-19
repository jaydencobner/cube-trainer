"use strict";

const assert=require("node:assert/strict");
const {methods}=require("../public/trainers/catalogue.js");
const {buildRecognitionModel}=require("../public/recognition/model.js");
const {recognitionFeatures}=require("../public/recognition/features.js");
const model=buildRecognitionModel(methods.find(m=>m.id==="advanced"),
  methods[0].trainers.find(t=>t.id==="bh"));
const {readings,byCase,subset}=model;
const features=recognitionFeatures();
const {count,filter,patterns,pair,route}=features;
const pattern=Object.fromEntries(patterns.map(f=>[f.id,f]));
assert.equal(readings.length,15552);
assert.equal(byCase.size,3916);
assert.equal(count(readings,"orientation"),216);
assert.equal(count(readings,"oll"),58);
assert.equal(count(readings,"ollcp"),332);
assert.equal(count(readings,"coll"),43);
assert.equal(count(readings,"bh"),12);
assert.equal(count(readings,"cpName"),6);
assert.equal(new Set(readings.map(s=>s.stickers.join())).size,15552);
for(const list of byCase.values()){
  assert([1,2,4].includes(list.length));
  assert.deepEqual(list.map(s=>s.angle),Array.from({length:list.length},(_,i)=>i));
}
const groups=new Map(), vocab=new Map();
for(const s of readings){
  assert.equal(s.stickers[6],null);
  assert.equal(s.stickers[7],s.eo[2]?null:4);
  assert.equal(s.stickers[3],s.eo[3]?null:4);
  assert.equal(s.stickers[s.eo[0]?1:10],s.ep[0]);
  assert.equal(s.stickers[s.eo[1]?5:13],s.ep[1]);
  assert(s.collRefs.every(i=>features.side(i===6?s.backTop:s.stickers[i])));
  const key=s.orientation;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(s);
  for(const f of features.cues(s)){
    assert(f.indices.every(i=>features.side(s.stickers[i])));
    vocab.set(f.label,true);
  }
}
for(const label of ["Outer double bars","Near alternating","Three alike","Cross-match","Headlights","Top match"])
  assert(vocab.has(label),label);
for(const S of groups.values()){
  assert.equal(S.length,72);
  // Same orientation, same complete set of comparisons must mean same reading.
  const keys=new Set(S.map(s=>features.pairs.map(f=>f.read(s)).join("|")));
  assert.equal(keys.size,72);
  for(const f of [pattern.bh,pattern.coll,pattern.outer,pattern.repeats]){
    const frequencies=new Map();
    for(const s of S)frequencies.set(f.read(s),(frequencies.get(f.read(s))??0)+1);
    for(const n of frequencies.values()){
      if(f.id==="repeats")assert(n<=2);
      else assert.equal(n,({bh:6,coll:12,outer:2})[f.id]);
    }
  }
}
const zb=subset({eoName:"Oriented"});
assert.equal(zb.length,1944);
assert.equal(count(zb,"key"),494);
assert.equal(subset({family:"Oriented"},zb).length,72);
const example=zb.find(s=>s.name==="S 61" && s.stickers[0]===4);
const fixed=filter(zb,pattern.co,example);
const check=pair(9,8);
assert.equal(check.read(example),"Opposite");
for(const [query,initial,left] of [[{},72,24],[{coll:"S1"},12,12],[{bh:"AsC"},6,2],
    [{name:["S 61","S 8"]},2,1]]){
  const pool=subset(query,fixed);
  assert.equal(pool.length,initial);
  assert.equal(filter(pool,check,example).length,left);
}
assert.deepEqual(filter(fixed,pattern.repeats,example).map(s=>s.name).sort(),["S 61","S 8"]);
for(const goal of ["key","oll","ollcp","coll","cpName","bh","family","eoName"]){
  const target=readings[9231];
  const steps=route(readings,goal,target);
  let pool=readings;
  for(const step of steps){
    const next=filter(pool,step.f,target);
    assert(next.length<pool.length && next.includes(target));
    assert.equal(count(next,goal),step.answers);
    pool=next;
  }
  assert.equal(count(pool,goal),1);
}
assert.throws(()=>route([], "key",example),/outside/);
console.log("Verified all 15,552 readings, visible features, custom subsets and recognition routes.");
