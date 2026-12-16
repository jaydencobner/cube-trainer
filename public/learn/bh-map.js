"use strict";

function mountBHMap(root,initialCP) {
  const labels = {Solved:"Solved",diag:"Diag",HoF:"HoF",HoL:"HoL",HoB:"HoB",HoR:"HoR"};
  const positions = ["Front right","Back right","Back left","Front left"];
  let cp = labels[initialCP] ? initialCP : "HoL";
  let start = "CsC", step = 0;
  root.innerHTML = `
    <h2>BH cycle map</h2>
    <p>Choose the starting CP and the pattern at front right. Follow the arrows around the same case.</p>
    <div class="bm-tabs" role="group" aria-label="Starting CP"></div>
    <div class="bm-options" role="group" aria-label="Front right pattern"></div>
    <div class="bm-ring">
      <span class="bm-centre"></span>
      <span aria-hidden="true">↗</span><span aria-hidden="true">↖</span>
      <span aria-hidden="true">↙</span><span aria-hidden="true">↘</span>
    </div>
    <div class="bm-foot"><strong aria-live="polite"></strong><button class="primary">Next view →</button></div>`;
  const get = s=>root.querySelector(s);
  function button(parent, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.onclick = ()=>{ action(); draw(); };
    get(parent).append(el);
    return el;
  }
  const tabs = Object.keys(labels).map(key=>{
    const tab = button(".bm-tabs",()=>{cp=key;step=0;});
    tab.textContent = labels[key];
    return [key,tab];
  });
  const options = Object.keys(bhGuideNames).map(code=>[
    code,button(".bm-options",()=>{start=code;step=0;})
  ]);
  // Key by physical position. Two corners can have the same BH reading.
  const corners = positions.map((position,i)=>{
    const node = button(".bm-ring",()=>{step=i;});
    node.innerHTML = "<small></small><div></div><strong></strong>";
    return {node,render:createCube(zbTrainers.bh,node.querySelector("div"))};
  });
  const arrows = get(".bm-ring").querySelectorAll("[aria-hidden]");
  get(".bm-foot button").onclick = ()=>{step=(step+1)%4;draw();};
  function draw() {
    const rows = bhSequences.get(cp).rows;
    const {sequence,pll} = rows.find(r=>r.sequence[0]===start);
    const angles = deductionAngles(cp);
    for (const [key,tab] of tabs) tab.setAttribute("aria-pressed",key===cp);
    for (const [code,option] of options) {
      option.setAttribute("aria-pressed",code===start);
      option.textContent = bhAnswerLabel(code);
      option.title = rows.find(r=>r.sequence[0]===code).sequence.map(bhAnswerLabel).join(" → ");
    }
    get(".bm-centre").textContent = pll;
    corners.forEach(({node,render},i)=>{
      const code = sequence[i];
      node.querySelector("small").textContent = positions[i]+" · "+labels[angles[i]];
      node.querySelector("strong").textContent = bhAnswerLabel(code);
      render(zbTrainers.bh.cases.find(c=>c.name===code).views[0],cubePalette.colours[0]);
      node.setAttribute("aria-pressed",step===i);
      arrows[i].classList.toggle("active",step===i);
    });
    get(".bm-foot strong").textContent = [...sequence,start].map(code=>
      bhAnswerLabel(code).replace(" · "+code,"")).join(" → ");
  }
  draw();
  return draw;
}
