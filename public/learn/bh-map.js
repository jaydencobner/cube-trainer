"use strict";

// Each arrow is one quarter turn from the selected CP. Headlights move
// too, so the next step must use the destination CP's own map.
function mountBHMap(root,initialCP) {
  const codes = Object.keys(bhGuideNames);
  const labels = {Solved:"Solved",diag:"Diag",HoF:"HoF",HoL:"HoL",HoB:"HoB",HoR:"HoR"};
  let cp = labels[initialCP] ? initialCP : "Solved";
  let focus = "CsA";
  let pinned = false;
  root.innerHTML = `
    <div class="bm-head"><h2>BH cycle map</h2><button class="secondary bm-pin" aria-pressed="false">Fixed positions</button></div>
    <div class="bm-tabs" role="group" aria-label="Starting corner permutation"></div>
    <p class="bm-note"></p>
    <div class="bm-plot"><svg aria-hidden="true"></svg></div>
    <div class="bm-foot"><div aria-live="polite"><small></small><strong></strong></div>
      <button class="primary bm-step">Next view →</button></div>
    <div class="bm-track"></div>`;
  const get = s => root.querySelector(s);
  const plot = get(".bm-plot"),svg = get("svg");
  const nodes = new Map();
  const ns = "http://www.w3.org/2000/svg";
  const colours = ["#a1cbff","#ffae80","#c5aaff","#71dbc6","#fba7d4"];
  const tabButtons = new Map();
  const button = (parent,text,fn) => {
    const el = document.createElement("button");
    el.textContent = text;
    el.onclick = fn;
    parent.append(el);
    return el;
  };
  function label(code) {
    const text = bhAnswerLabel(code);
    return text.endsWith(" · "+code) ? text.slice(0,-6) : text;
  }
  for (const [key,name] of Object.entries(labels)) {
    tabButtons.set(key,button(get(".bm-tabs"),name,()=>{ cp=key; draw(); }));
  }
  for (const code of codes) {
    const node = button(plot,"",()=>{ focus=code; draw(); });
    node.className = "bm-node";
    const cube = document.createElement("div");
    const item = zbTrainers.bh.cases.find(c=>c.name===code);
    createCube(zbTrainers.bh,cube)(item.views[0],cubePalette.colours[0]);
    const name = document.createElement("strong");
    name.textContent = label(code);
    node.append(cube,name);
    nodes.set(code,node);
  }

  // Group the one-step mapping into disjoint rings. These are layout
  // groups only. The four physical views below come from the original row.
  function layout(rows) {
    const next = new Map(rows.map(r=>r.sequence.slice(0,2)));
    const groups = [];
    while (next.size) {
      const group = [];
      let a = next.keys().next().value;
      while (next.has(a)) {
        group.push(a);
        const b = next.get(a);
        next.delete(a);
        a = b;
      }
      groups.push(group);
    }
    groups.sort((a,b)=>b.length-a.length);
    const slots = groups.length===2 ? [[0,1,5,9,8,4],[2,3,7,11,10,6]] :
      [[0,1,5,4],[2,3,7,6],[9,10],[8],[11]];
    const places = {};
    // Stable compass positions allow comparing different CP maps.
    const ring = ["AsC","OxC","CxO","CsC","OsO","OsA","CsA","OxO","AsA","OsC","CsO","AsO"];
    groups.forEach((group,i)=>group.forEach((code,j)=>{
      const slot = slots[i][j];
      const angle = ring.indexOf(code)*Math.PI/6 - Math.PI/2;
      places[code] = pinned ?
        [400+319*Math.cos(angle),332+270*Math.sin(angle),colours[i]] :
        [100+200*(slot%4),78+161*Math.floor(slot/4),colours[i]];
    }));
    return places;
  }
  function path(d,colour,active) {
    const line = document.createElementNS(ns,"path");
    line.setAttribute("d",d);
    line.setAttribute("fill","none");
    line.setAttribute("stroke",colour);
    line.setAttribute("stroke-width",active?5:3);
    line.setAttribute("opacity",active?1:0.84);
    svg.append(line);
    const end = line.getTotalLength();
    const tip = line.getPointAtLength(end),tail = line.getPointAtLength(end-7);
    const arrow = document.createElementNS(ns,"path");
    arrow.setAttribute("d","M0 0 L-16 -8 L-13 0 L-16 8 Z");
    arrow.setAttribute("transform",`translate(${tip.x} ${tip.y}) rotate(${Math.atan2(tip.y-tail.y,tip.x-tail.x)*180/Math.PI})`);
    arrow.setAttribute("fill",colour);
    svg.append(arrow);
  }
  function draw() {
    const rows = bhSequences.get(cp).rows;
    const places = layout(rows);
    const angles = deductionAngles(cp);
    const current = rows.find(r=>r.sequence[0]===focus);
    const target = current.sequence[1];
    const height = pinned ? 664 : 478;
    plot.style.aspectRatio = "800/"+height;
    svg.setAttribute("viewBox","0 0 800 "+height);
    svg.replaceChildren();
    for (const [key,tab] of tabButtons) tab.setAttribute("aria-pressed",key===cp);
    get(".bm-note").textContent = "Each arrow starts at "+labels[cp]+" and goes to "+labels[angles[1]]+
      " after 90° (front + right → right + back). "+
      (cp===angles[1] ? "Select a pattern to trace its four views." : "Headlights move each turn. Use Next view to switch maps and follow the same case.");
    // Draw the selected edge last so crossings never cover it.
    for (const row of [...rows.filter(r=>r!==current),current]) {
      const [a,b] = row.sequence;
      const [x,y,colour] = places[a], [u,v] = places[b];
      const el = nodes.get(a);
      el.style.left = x/8+"%";
      el.style.top = y/height*100+"%";
      el.setAttribute("aria-pressed",a===focus);
      el.classList.toggle("bm-dest",a===target);
      el.title = bhAnswerLabel(a)+" → "+bhAnswerLabel(b);
      el.setAttribute("aria-label",el.title);
      const paint = a===focus ? "#d5fa79" : colour;
      if (a===b) {
        const sign = x<400?-1:1;
        const side = pinned ? -sign : sign;
        path(`M${x+side*59} ${y-23} c${side*48} -52 ${side*48} 98 0 46`,paint,a===focus);
      } else {
        const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
        const pair = rows.some(r=>r.sequence[0]===b && r.sequence[1]===a);
        const gap = Math.max(Math.abs(dx)/62,Math.abs(dy)/51);
        const sx=dx/gap,sy=dy/gap,ox=pair?dy/len*16:0,oy=pair?-dx/len*16:0;
        path(`M${x+sx+ox} ${y+sy+oy} L${u-sx+ox} ${v-sy+oy}`,paint,a===focus);
      }
    }
    get(".bm-foot small").textContent = current.pll+"   /   "+labels[cp]+" → "+labels[angles[1]];
    get(".bm-foot strong").textContent = bhAnswerLabel(focus)+" → "+bhAnswerLabel(target);
    get(".bm-step").onclick = ()=>{cp=angles[1];focus=target;draw();};
    const track = get(".bm-track");
    track.replaceChildren();
    current.sequence.forEach((code,i)=>{
      const cell = button(track,"",()=>{cp=angles[i];focus=code;draw();nodes.get(code).focus();});
      const angle = document.createElement("small");
      angle.textContent = labels[angles[i]]+" · "+(90*i)+"°";
      cell.append(angle,label(code));
    });
  }
  get(".bm-pin").onclick = function() {
    pinned = !pinned;
    this.setAttribute("aria-pressed",pinned);
    draw();
  };
  draw();
  return () => {
    for (const [code,node] of nodes) node.querySelector("strong").textContent = label(code);
    draw();
  };
}
