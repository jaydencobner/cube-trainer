"use strict";

// Every observation depends only on painted stickers, including flipped edges.
// A feature partitions the current pool by what the solver can actually see.
function recognitionFeatures(includeBack=false) {
  const names = ["Left top","Front edge top","Near top","Left edge top","Centre",
    "Right edge top","Back top","Back edge top","Right top","Front left",
    "Front edge","Front right","Right back","Right edge","Right front"];
  const near = [2,11,14], left = [0,9], right = [8,12], edges = [1,10,5,13];
  const outside = [...left,...right,...edges];
  const slots = [...near,...outside,...(includeBack?[6]:[])];
  const side = c=>Number.isInteger(c) && c>=0 && c<4;
  function feature(id,label,indices,read) {
    return {id,label,indices,read};
  }
  const orientation = (id,label,indices,values)=>feature(id,label,indices,s=>{
    const i = indices.findIndex(k=>s.stickers[k]===4);
    return values[i<0?indices.length:i];
  });
  const positions = [
    orientation("near","Near corner",near,["Upright","Front twist","Right twist"]),
    orientation("left","Left corner",left,["On top","On front","Hidden"]),
    orientation("right","Right corner",right,["On top","On right","Hidden"]),
    ...[1,5,7,3].map((k,i)=>orientation("edge"+i,["Front","Right","Back","Left"][i]+" edge",[k],["Oriented","Flipped"]))
  ];
  function pair(a,b) {
    const indices = [a,b].sort((x,y)=>x-y);
    if (a===b || !indices.every(k=>slots.includes(k))) throw Error("Invalid comparison");
    return feature("pair-"+indices.join("-"),indices.map(i=>names[i]).join(" + "),indices,s=>{
      const x=s.stickers[a], y=s.stickers[b];
      if (!side(x)||!side(y)) return "Top colour present";
      return ["Same","Adjacent","Opposite","Adjacent"][(x-y+4)%4];
    });
  }
  const pairs = slots.flatMap((a,i)=>slots.slice(i+1).map(b=>pair(a,b)));
  function relative(indices,s) {
    const colours=indices.map(i=>s.stickers[i]);
    const base=colours.find(side);
    return colours.map(x=>side(x)?(x-base+4)%4:"T").join("");
  }
  const patterns = [
    feature("co","CO",[...left,...near,...right],s=>positions.slice(0,3).map(f=>f.read(s)).join("/")),
    feature("eo","EO",[1,5,7,3],s=>[1,5,7,3].map(i=>Number(s.stickers[i]!==4)).join("")),
    feature("bh","BH",[...near,...edges],s=>relative([...near,...edges],s)),
    feature("coll","COLL",[...near,...left,...right],s=>relative([...near,...left,...right],s)),
    feature("outer","Outer",outside,s=>relative(outside,s)),
    feature("repeats","All colour repeats",slots,s=>{
      const v=slots.map(i=>s.stickers[i]);
      return v.map(c=>side(c)?v.indexOf(c).toString(16):"T").join("");
    })
  ];
  // A positive cue asserts a particular match, not the absence of other
  // matches. Unrelated colours remain unknown until explicitly checked.
  function cues(target) {
    const groups=new Map();
    for (const i of slots) {
      const c=target.stickers[i];
      if (!side(c)) continue;
      if (!groups.has(c)) groups.set(c,[]);
      groups.get(c).push(i);
    }
    const result=[];
    // Two distinct repeated colours along one of the visible four-sticker strips.
    for (const [area,indices] of [["Near",[10,11,14,13]],["Outer",[9,10,13,12]]]) {
      const shape=s=>{
        const [a,b,c,d]=indices.map(i=>s.stickers[i]);
        if (![a,b,c,d].every(side)) return null;
        if (a===b && c===d && a!==c) return "double bars";
        if (a===c && b===d && a!==b) return "alternating";
        return null;
      };
      const type=shape(target);
      if (type) result.push(feature("strip-"+area,area+" "+type,indices,shape));
    }
    for (const group of groups.values()) {
      if (group.length>=3) result.push(feature("triple-"+group.join("-"),"Three alike",group,
        s=>side(s.stickers[group[0]]) && group.every(i=>s.stickers[i]===s.stickers[group[0]])));
      for (const a of group) for (const b of group) if (a<b) {
        const match=pair(a,b);
        const label=({"9-10":"Outer bar","10-11":"Near bar","12-13":"Outer bar","13-14":"Near bar",
          "9-11":"Headlights","12-14":"Headlights","9-13":"Cross-match","10-12":"Cross-match",
          "10-14":"Cross-match","11-13":"Cross-match"})[a+"-"+b] ?? (b<9?"Top match":"Match");
        result.push({...match,label});
      }
    }
    return result;
  }
  function filter(pool,f,target) {
    const value=f.read(target);
    return pool.filter(s=>f.read(s)===value);
  }
  function count(pool,goal) {
    return new Set(pool.map(s=>s[goal])).size;
  }
  // Greedy, answer-blind minimax. Prefer a smaller worst branch of distinct
  // answers, then a smaller expected answer count and fewer tied readings.
  function suggest(pool,goal="key") {
    if (count(pool,goal)<=1) return null;
    let best=null;
    for (const f of [...positions,...pairs]) {
      const parts=new Map();
      for (const s of pool) {
        const value=f.read(s);
        if (!parts.has(value)) parts.set(value,[]);
        parts.get(value).push(s);
      }
      if (parts.size<2 || parts.has("Top colour present")) continue;
      const branches=Array.from(parts,([value,part])=>({value,size:part.length,answers:count(part,goal)}));
      const worst=Math.max(...branches.map(b=>b.answers));
      const expected=branches.reduce((n,b)=>n+b.size*b.answers,0);
      const ties=branches.reduce((n,b)=>n+b.size*b.size,0);
      if (!best || worst<best.worst || (worst===best.worst &&
          (expected<best.expected || (expected===best.expected && ties<best.ties))))
        best={f,branches,worst,expected,ties};
    }
    return best;
  }
  // Follow one branch, without building the other branches up front.
  function route(pool,goal,target) {
    if (!pool.includes(target)) throw Error("Example outside this subset");
    const steps=[];
    while (count(pool,goal)>1) {
      const next=suggest(pool,goal);
      if (!next) throw Error("No visible comparison separates these answers");
      const {f}=next;
      pool=filter(pool,f,target);
      steps.push({f,value:f.read(target),answers:count(pool,goal)});
    }
    return steps;
  }
  return {names,slots,positions,patterns,pair,pairs,cues,filter,count,suggest,route,side};
}
if (typeof module!=="undefined") module.exports={recognitionFeatures};
