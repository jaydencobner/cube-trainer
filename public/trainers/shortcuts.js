"use strict";

function pairCode(view,[a,b]) {
  return "CAOA"[(view[a]-view[b]+4)%4];
}

// In clockwise order around a corner, each non-top sticker is either
// one or two steps past the top colour. Compare the odd one out with
// the other two. The three stickers must belong to different corners.
function pivotChecks(view,co,original) {
  const slots = [[3,0],[3,2],[0,0],[0,1],[0,2],[1,0],[1,1],[2,0]];
  const step = slots.map(([piece,slot])=>(slot+3-co[piece])%3);
  const visible = slots.map((_,i)=>i).filter(i=>step[i] && view[i]!=null);
  const choices = [];
  for (const p of visible) for (const a of visible) for (const b of visible) {
    if (new Set([p,a,b].map(i=>slots[i][0])).size!==3) continue;
    if (step[a]!==step[b] || step[a]===step[p]) continue;
    // Prefer top stickers and preserve familiar comparisons when possible.
    const checks = [[p,a],[p,b]];
    const score = checks.reduce((s,pair,i)=>s+Number(pair.every(k=>original[i].indices.includes(k))),0)*4
      + [p,a,b].filter(i=>slots[i][1]===0).length;
    choices.push({checks,score});
  }
  const {checks} = choices.sort((a,b)=>b.score-a.score)[0];
  const code = checks.map(pair=>pairCode(view,pair)).join("");
  const pivot = checks[0][0];
  const sign = step[pivot]===1 ? -1 : 1;
  const offsets = {C:sign,O:-sign,A:2};
  const order = Array(4).fill(null);
  order[slots[pivot][0]] = 0;
  checks.forEach(([,target],i)=>order[slots[target][0]] = (4+offsets[code[i]])%4);
  order[order.indexOf(null)] = 6-order.reduce((sum,x)=>sum+(x??0),0);
  const cp = order.map(x=>(x-order[0]+4)%4);
  return {checks,code,cp,sign};
}

// Positions are front edge, front reference, right reference, right edge.
function shortBH(view) {
  const checks = [];
  function compare(a,b) {
    checks.push([a,b]);
    return pairCode(view,[a,b]);
  }
  const first = compare(0,1);
  let pattern;
  if (first!=="A") pattern = first+"s"+compare(3,2);
  else {
    const second = compare(3,1);
    if (second==="A") pattern = "As"+compare(3,2);
    else {
      const third = compare(0,2);
      pattern = third==="C" && second==="C" ? "AsA" : third+"x"+second;
    }
  }
  return {checks,pattern,code:checks.map(pair=>pairCode(view,pair)).join("")};
}

// Reflect across the vertical plane through the near and far corners.
function mirrorLayer({co,cp,eo,ep}) {
  const corners=[0,3,2,1], edges=[1,0,3,2];
  return {co:corners.map(i=>(3-co[i])%3),cp:corners.map(i=>(4-cp[i])%4),
    eo:edges.map(i=>eo[i]),ep:edges.map(i=>(5-ep[i])%4)};
}

function inverseLayer(state) {
  const cp=[0,1,2,3].map(i=>state.cp.indexOf(i));
  const ep=[0,1,2,3].map(i=>state.ep.indexOf(i));
  return {cp,ep,co:cp.map(i=>(3-state.co[i])%3),eo:ep.map(i=>state.eo[i])};
}

if (typeof module !== "undefined") module.exports = {pivotChecks,shortBH,mirrorLayer,inverseLayer};
