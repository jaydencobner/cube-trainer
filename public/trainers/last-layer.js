"use strict";

// Clockwise from FR (corners) and F (edges). Colours 0..3 run around
// the equator, 4 is the top colour. A null sticker is never inspected.
function createLastLayer(coll, bh, pairs) {
  const rotate = (a,i) => a.slice(i).concat(a.slice(0,i));
  const relative = (a,base) => a.map(x => (x-base+4)%4);
  const markers = v => v.map(x => Number(x === 4)).join("");
  const families = new Map(), names = new Map(), corners = new Map();
  const patterns = new Map(), edgePairs = new Map();
  for (const item of bh.cases) {
    const [front,reference,,right] = item.views[0];
    edgePairs.set(item.name,relative([front,right],reference));
    for (const v of item.views) patterns.set(v.slice(0,4).join(),item.name);
  }

  function signature(v) {
    const base = v.find(x => x != null && x !== 4);
    return v.map(x => x == null || x === 4 ? x : (x-base+4)%4).join();
  }
  for (const item of coll.cases) for (const v of item.views) {
    families.set(markers(v),item.group);
    names.set(signature(v),item.name);
  }
  names.set(signature([4,0,4,0,1,4,1,4]),"Solved");

  function project(v, includeBH) {
    const family = families.get(markers(v));
    const refs = pairs(v,family).flatMap(p => p.indices);
    return v.map((x,i) => x === 4 || refs.includes(i) || (includeBH && i>=2 && i<=4) ? x : null);
  }

  function cornerView(co,cp) {
    const [fr,rb,bl,lf] = cp.map((c,i) => rotate([4,c,(c+1)%4],(3-co[i])%3));
    return [lf[0],lf[2],...fr,rb[0],rb[1],bl[0]];
  }

  // Fix the near corner's home colour to 0 to remove the four equivalent
  // colour offsets. Keep the viewing angle, including symmetric cases.
  for (let n=0;n<27;n++) {
    const co = [n%3,Math.floor(n/3)%3,Math.floor(n/9)];
    co.push((9-co[0]-co[1]-co[2])%3);
    for (let a=1;a<=3;a++) for (let b=1;b<=3;b++) {
      if (a === b) continue;
      const cp = [0,a,b,6-a-b];
      const key = signature(project(cornerView(co,cp),false));
      if (!names.has(key) || corners.has(key)) throw Error("Missing or ambiguous COLL view " + key);
      corners.set(key,{co,cp,coll:names.get(key)});
    }
  }

  // Build only the information visible in the two recognition steps.
  function show({co,cp,eo,ep}) {
    const v = project(cornerView(co,cp),true);
    const top = eo.map(flip => flip ? null : 4);
    const side = [0,1].map(i => {
      if (!eo[i]) return ep[i];
      top[i] = ep[i];
      return 4;
    });
    return {v,top,side};
  }

  // Keep the COLL references plus the four edge orientation bits.
  function showOLLCP({co,cp,eo}) {
    return [...project(cornerView(co,cp),false),...eo];
  }

  function readOLLCP({v,top}) {
    const c = corners.get(signature(project(v,false)));
    if (!c) throw Error("Unknown COLL view");
    return {...c,eo:top.map(x => Number(x !== 4))};
  }

  // No B or L edge is passed to BH. A flipped edge exposes its colour on U.
  function readNear(near,front,right) {
    const twist = near.indexOf(4);
    const [up,f,r] = rotate(near,twist);
    const flips = Number(front[0] !== 4) + 2*Number(right[0] !== 4);
    const view = [front[flips & 1 ? 0 : 1],f,r,right[flips & 2 ? 0 : 1]];
    const pattern = patterns.get(view.join());
    if (up !== 4 || !pattern) throw Error("Unknown BH view");
    if (twist || flips) view.push(twist);
    if (flips) view.push(flips);
    return {pattern,view};
  }

  function parity(p) {
    let odd = 0;
    for (let i=0;i<p.length;i++) for (let j=0;j<i;j++) if (p[j]>p[i]) odd ^= 1;
    return odd;
  }

  // Canonical IDs are independent of both viewing angle and colour offset.
  function identify({co,cp,eo,ep}) {
    const keys = [];
    for (let i=0;i<4;i++) {
      const oll = rotate(co,i).join("") + "/" + rotate(eo,i).join("");
      const ollcp = oll + "/" + relative(rotate(cp,i),cp[i]).join("");
      keys.push(ep ? ollcp + "/" + relative(rotate(ep,i),cp[i]).join("") : ollcp);
    }
    const full = keys.sort()[0];
    const [twists,flips,corners] = full.split("/");
    const oll = twists + "/" + flips;
    return {oll,ollcp:oll + "/" + corners,full:ep ? full : undefined};
  }

  function read(input) {
    const first = readOLLCP(input);
    const {v,top,side} = input;
    const {pattern,view} = readNear(v.slice(2,5),[top[0],side[0]],[top[1],side[1]]);
    return {...combine(first,pattern),view};
  }

  // The angle-specific OLLCP reading and a single BH name suffice.
  function combine(first,pattern) {
    const edges = edgePairs.get(pattern);
    if (!edges) throw Error("Unknown BH pattern");
    const rest = [0,1,2,3].filter(x => !edges.includes(x));
    if (parity(edges.concat(rest)) !== parity(first.cp)) rest.reverse();
    const ep = edges.concat(rest);
    return {...first,ep,pattern,ids:identify({...first,ep})};
  }
  function readZBLL(view) {
    return read({v:view.slice(0,8),top:[4,4,4,4],side:view.slice(8,10)});
  }
  // One state per fixed viewing angle, normalised to the near corner.
  function* states() {
    for (const corner of corners.values()) for (let mask=0;mask<8;mask++) {
      const eo = [mask&1,(mask>>1)&1,(mask>>2)&1];
      eo.push(eo[0]^eo[1]^eo[2]);
      for (const item of bh.cases) yield combine({...corner,eo},item.name);
    }
  }
  return {show,showOLLCP,read,readOLLCP,readNear,combine,identify,readZBLL,states,cornerView};
}
if (typeof module !== "undefined") module.exports = {createLastLayer};
