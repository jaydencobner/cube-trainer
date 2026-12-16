"use strict";

function mountBHMap(root,initialCP) {
  const labels = {Solved:"Solved",diag:"Diag",HoF:"HoF",HoL:"HoL",HoB:"HoB",HoR:"HoR"};
  const ring = ["AsC","OxC","CsA","CsC","AsA","OsA","OsO","OxO","AsO","CxO","CsO","OsC"];
  let cp = labels[initialCP] ? initialCP : "HoL";
  let start = null;
  root.innerHTML = `<h2>BH cycle map</h2>
    <div class="bm-tabs" role="group" aria-label="Starting CP"></div>
    <div class="bm-foot"><strong aria-live="polite"></strong><button type="button">Clear trace</button></div>
    <div class="bm-plot"><svg viewBox="0 0 840 840" aria-hidden="true"></svg></div>
    <p>Each blue arrow shows the next view from the selected CP. Select a pattern to trace all four turns in green. Headlights move with each turn.</p>`;
  const get = s=>root.querySelector(s);
  const svg = get("svg"), nodes = new Map();
  function button(parent,action) {
    const el = document.createElement("button");
    el.type = "button";
    el.onclick = ()=>{action();draw();};
    get(parent).append(el);
    return el;
  }
  const tabs = Object.keys(labels).map(key=>{
    const tab = button(".bm-tabs",()=>{cp=key;});
    tab.textContent = labels[key];
    return [key,tab];
  });
  ring.forEach((code,i)=>{
    const angle=i*Math.PI/6-Math.PI/2;
    const x=420+340*Math.cos(angle),y=420+340*Math.sin(angle);
    const node=button(".bm-plot",()=>{start=start===code?null:code;});
    node.className="bm-node";
    node.style.left=x/8.4+"%";
    node.style.top=y/8.4+"%";
    const cube=document.createElement("div"), name=document.createElement("strong");
    node.append(cube,name);
    createCube(zbTrainers.bh,cube)(zbTrainers.bh.cases.find(c=>c.name===code).views[0],cubePalette.colours[0]);
    nodes.set(code,{node,name,x,y});
  });
  function shape(tag,attrs) {
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [key,val] of Object.entries(attrs)) el.setAttribute(key,val);
    svg.append(el);
    return el;
  }
  function arrow(a,b,steps) {
    const {x,y}=nodes.get(a),{x:u,y:v}=nodes.get(b);
    const colour=steps?"#d5fa79":start?"#536a86":"#96c5ff";
    let d;
    if(a===b){
      const dx=(420-x)/340,dy=(420-y)/340;
      const point=(r,t)=>[x+r*dx-t*dy,y+r*dy+t*dx].join(" ");
      d="M"+point(77,-30)+" C"+point(190,-108)+" "+point(190,108)+" "+point(77,30);
    }else{
      const len=Math.hypot(u-x,v-y),dx=(u-x)/len,dy=(v-y)/len;
      const pad=Math.min(67/Math.abs(dx),55/Math.abs(dy));
      const bend=Math.min(50,(len-pad*2)*.28);
      d=`M${x+pad*dx} ${y+pad*dy} Q${(x+u)/2-dy*bend} ${(y+v)/2+dx*bend} ${u-pad*dx} ${v-pad*dy}`;
    }
    const line=shape("path",{d,fill:"none",stroke:colour,"stroke-width":steps?5:3});
    const len=line.getTotalLength(),tip=line.getPointAtLength(len),tail=line.getPointAtLength(len-6);
    const angle=Math.atan2(tip.y-tail.y,tip.x-tail.x)*180/Math.PI;
    shape("polygon",{points:"0,0 -16,-8 -13,0 -16,8",fill:colour,transform:`translate(${tip.x} ${tip.y}) rotate(${angle})`});
    if(steps) {
      const point=line.getPointAtLength(len*.45);
      if(len<95){
        point.x-=22*Math.sin(angle*Math.PI/180);
        point.y+=22*Math.cos(angle*Math.PI/180);
      }
      return {point,steps};
    }
  }
  function draw(){
    const rows=bhSequences.get(cp).rows;
    const current=rows.find(r=>r.sequence[0]===start);
    const label=code=>bhAnswerLabel(code).replace(" · "+code,"");
    for(const [key,tab] of tabs) tab.setAttribute("aria-pressed",key===cp);
    svg.replaceChildren();
    for(const {sequence:[a,b]} of rows){
      const {node,name}=nodes.get(a);
      name.textContent=label(a);
      node.title=bhAnswerLabel(a)+" → "+bhAnswerLabel(b);
      node.setAttribute("aria-label",node.title);
      node.setAttribute("aria-pressed",a===start);
      node.classList.toggle("trace",!!current?.sequence.includes(a));
      arrow(a,b);
    }
    get(".bm-foot button").hidden=!current;
    get(".bm-foot strong").textContent=current ?
      current.pll+" · "+[...current.sequence,start].map(label).join(" → ") :
      labels[cp]+" · Select any starting pattern";
    if(!current) return;
    // A route can visit the same pattern or traverse the same edge twice.
    const route=new Map();
    current.sequence.forEach((a,i)=>{
      const b=current.sequence[(i+1)%4], key=a+b;
      if(!route.has(key)) route.set(key,{a,b,steps:[]});
      route.get(key).steps.push(i+1);
    });
    const badges=Array.from(route.values(),({a,b,steps})=>arrow(a,b,steps));
    for(const {point:{x,y},steps} of badges){
      shape("circle",{cx:x,cy:y,r:steps.length>1?23:14,fill:"#d5fa79"});
      shape("text",{x,y:y+6,"text-anchor":"middle","font-size":17,"font-weight":800,fill:"#11141c"}).textContent=steps.join(",");
    }
  }
  get(".bm-foot button").onclick=()=>{start=null;draw();};
  draw();
  return draw;
}
