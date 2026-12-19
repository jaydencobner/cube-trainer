"use strict";

// The catalogue names canonical cases. A reading keeps the angle as well.
// Side colours 0..3 follow the palette ring. 4 is top, null is unobserved.
function buildRecognitionModel(advanced,bh) {
  const browser = typeof module === "undefined";
  const engine = browser ? createLastLayer : require("../trainers/last-layer.js").createLastLayer;
  const orders = browser ? cornerOrders : require("../trainers/deductions.js").cornerOrders;
  const pairs = browser ? collPairs : require("../trainers/advanced.js").collPairs;
  const cpNames = new Map(Object.entries(orders).map(([label,key])=>[key,label]));
  const trainers = Object.fromEntries(advanced.trainers.map(t=>[t.id,t]));
  const coll = trainers.coll;
  const reader = engine(coll,bh,pairs);
  const families = new Map(coll.cases.map(c=>[c.name,c.group]));
  const catalogue = new Map(trainers["1lll"].cases.map(c=>[c.id,c]));
  const skip = reader.identify({co:[0,0,0,0],cp:[0,1,2,3],eo:[0,0,0,0],ep:[0,1,2,3]}).full;
  const readings = [];
  const byCase = new Map();
  for (const state of reader.states()) {
    const {co,cp,eo,ep,ids,pattern} = state;
    const key = "ll-"+ids.full.replaceAll("/","-");
    const item = catalogue.get(key);
    if (!item && ids.full!==skip) throw Error("Uncatalogued reading "+key);
    const v = reader.cornerView(co,cp);
    const stickers = Array(15).fill(null);
    stickers[4] = 4;
    // The far corner is deliberately unavailable. Back/left edge slots
    // report orientation only, never their side colours.
    coll.sides.slice(0,7).forEach((slot,i)=>stickers[slot]=v[i]);
    [1,5,7,3].forEach((slot,i)=>stickers[slot]=eo[i] ? (i<2 ? ep[i] : null) : 4);
    stickers[10] = eo[0] ? 4 : ep[0];
    stickers[13] = eo[1] ? 4 : ep[1];
    const family = families.get(state.coll) ?? "Oriented";
    const flips = eo.reduce((a,b)=>a+b,0);
    const reading = {
      ...state, key, name:item?.name ?? "Skip", stickers, backTop:v[7],
      family, cpName:cpNames.get(cp.join("")),
      eoName:flips===0?"Oriented":flips===4?"Four flipped":eo[0]===eo[2]?"Opposite":"Adjacent",
      oll:item?.oll ?? "OLL skip", ollcp:item?.group ?? "OLLCP skip",
      twist:co[0], edgeFlips:eo[0]+2*eo[1], bh:pattern,
      collRefs:pairs(v,family).flatMap(pair=>pair.indices.map(i=>coll.sides[i])),
      orientation:co.join("")+"/"+eo.join("")
    };
    readings.push(reading);
    if (!byCase.has(key)) byCase.set(key,[]);
    byCase.get(key).push(reading);
  }
  // Sort the unique angles in turn order, retaining 1 or 2 for symmetric cases.
  for (const views of byCase.values()) {
    const ref = views[0];
    function turnIndex(view) {
      return [0,1,2,3].find(i=>[0,1,2,3].every(j=>{
        const k = (i+j)%4;
        return view.co[j]===ref.co[k] && view.eo[j]===ref.eo[k] &&
          view.cp[j]===(ref.cp[k]-ref.cp[i]+4)%4 && view.ep[j]===(ref.ep[k]-ref.cp[i]+4)%4;
      }));
    }
    for (const view of views) view.angle = turnIndex(view);
    views.sort((a,b)=>a.angle-b.angle);
  }
  // OR within one field, AND across fields. A caller can also supply a
  // predicate for arbitrary algorithm sets or personal tags.
  function subset(filters={},candidate=readings) {
    const tests = Object.entries(filters).map(([field,value])=>{
      if (typeof value==="function") return s=>value(s[field],s);
      const accepted = new Set(Array.isArray(value) ? value : [value]);
      return s=>accepted.has(s[field]);
    });
    return candidate.filter(s=>tests.every(test=>test(s)));
  }
  return {readings,byCase,subset};
}
if (typeof module !== "undefined") module.exports = {buildRecognitionModel};
