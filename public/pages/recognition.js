"use strict";

function startLab() {
  const bh = fundamentals.trainers.find(t=>t.id==="bh");
  const model = buildRecognitionModel(advancedLastLayer(bh),bh);
  let features = recognitionFeatures();
  const {count,filter} = features;
  const chosen = new Set();
  const sortNames = new Intl.Collator("en",{numeric:true}).compare;
  const sorted = rows=>Array.from(new Set(rows)).sort(sortNames);
  const fields = {family:"CO family",eoName:"EO shape",cpName:"CP",coll:"COLL",
    oll:"OLL",ollcp:"OLLCP",bh:"BH",twist:"Near corner",edgeFlips:"Visible flips"};
  const displayName = (field,value)=>{
    if(field==="bh") return bhGuideNames[value];
    if(field==="twist") return bhCorners[value];
    if(field==="edgeFlips") return bhEdges[value];
    return value;
  };
  const selectors = {};
  let target, allowed, cases, stack, first, suggestion;
  const current = ()=>stack.at(-1).rows;
  const goal = ()=>byId("goal").value;
  const answers = rows=>count(rows,goal());
  const label = s=>goal()==="key"?s.name:displayName(goal(),s[goal()]);
  const colour = ()=>cubePalette.colours.find(c=>c.name===byId("colour").value);
  const format = n=>n.toLocaleString("en-GB");

  function node(parent,tag,text) {
    const el=document.createElement(tag);
    if(text!==undefined) el.textContent=text;
    parent.append(el);
    return el;
  }
  function button(parent,text,action) {
    const b=node(parent,"button",text);
    b.onclick=action;
    return b;
  }
  function options(select,items) {
    const list=document.createDocumentFragment();
    for(const [value,text] of items) node(list,"option",text).value=value;
    select.replaceChildren(list);
  }
  function paint(container,s) {
    // The lab uses the normal cube renderer with a complete sticker mask.
    const show=createCube({format:"corner-pairs-v2",sides:features.names.map((_,i)=>i)},container);
    show(s.stickers,colour());
    return [...container.querySelectorAll("path")];
  }
  function mark(indices=[],text="Select two side-colour stickers to compare them.") {
    byId("display").querySelectorAll("path").forEach((el,i)=>{
      el.style.stroke=indices.includes(i)?"#ff50db":"#000";
      el.style.strokeWidth=indices.includes(i)?"1.55":"0.7";
    });
    byId("caption").textContent=text;
  }
  function highlight(f) {
    mark(f.indices,f.indices.map(i=>features.names[i]).join(" · "));
  }
  function pick(i) {
    if(answers(current())===1) return;
    if(first===i){first=null;mark();return;}
    if(first==null){
      first=i;
      mark([i],features.names[i]+" selected. Choose another sticker.");
    } else apply(features.pair(first,i));
  }
  function draw() {
    const paths=paint(byId("display"),target);
    paths.forEach((el,i)=>{
      if(!features.side(target.stickers[i])) return;
      el.setAttribute("tabindex","0");
      el.setAttribute("role","button");
      el.setAttribute("aria-label",features.names[i]);
      el.onclick=()=>pick(i);
      el.onkeydown=ev=>{
        if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();pick(i);}
      };
    });
    const turns=byId("turns");
    turns.replaceChildren();
    for(const view of model.byCase.get(target.key)) {
      const b=button(turns,"",()=>start(view));
      b.setAttribute("aria-label","Angle "+(view.angle+1));
      b.setAttribute("aria-pressed",view===target);
      b.disabled=!allowed.has(view);
      paint(node(b,"span"),view);
    }
    byId("metadata").textContent=[target.family,target.oll,target.coll==="Solved"?"COLL skip":target.coll,"CP "+target.cpName,
      bhGuideNames[target.bh],bhCorners[target.twist],bhEdges[target.edgeFlips]].join(" · ");
  }
  function cueName(f) {
    if (f.id.startsWith("triple") || f.id.startsWith("pair")) {
      const ring=cubePalette.rings[colour().name];
      return cubePalette.colours[ring[target.stickers[f.indices[0]]]].name+" · "+f.label;
    }
    return f.label;
  }
  function apply(f) {
    const rows=filter(current(),f,target);
    const result=f.read(target);
    const text=f.id.startsWith("pair-") ? f.indices.map(i=>features.names[i]).join(" + ")+" · "+result :
      features.positions.includes(f) ? f.label+" · "+result : cueName(f);
    if(rows.length<current().length) {
      stack.push({rows,text});
      analyse();
      mark(f.indices,text);
    } else {
      first=null;
      mark(f.indices,text+" · Already known");
    }
  }
  function featureButtons(container,items) {
    container.replaceChildren();
    for(const f of items) {
      const matches=filter(current(),f,target);
      if(matches.length===current().length) continue;
      const b=button(container,cueName(f),()=>apply(f));
      node(b,"b",format(answers(matches)));
      b.title=f.indices.map(i=>features.names[i]).join(" + ");
      b.onmouseenter=b.onfocus=()=>{if(first==null)highlight(f);};
      b.onmouseleave=b.onblur=()=>{if(first==null)mark();};
    }
    if(!container.children.length) node(container,"p","No further reduction here.");
  }
  function guide() {
    const list=byId("route");
    list.replaceChildren();
    if(!byId("guide").open)return;
    const steps=features.route(current(),goal(),target);
    for(const [i,{f,value,answers:n}] of steps.entries()){
      const line=button(list,(i+1)+". "+f.label+" · "+value+" → "+format(n),()=>{
        for(const step of steps.slice(0,i+1)){
          const rows=filter(current(),step.f,target);
          stack.push({rows,text:step.f.label+" · "+step.value});
        }
        analyse();
        highlight(f);
      });
      line.onmouseenter=line.onfocus=()=>highlight(f);
      line.onmouseleave=line.onblur=()=>mark();
    }
  }
  byId("guide").ontoggle=guide;
  function analyse() {
    first=null;
    const rows=current(),n=answers(rows);
    byId("remaining").textContent=format(n)+(n===1?" answer":" answers");
    byId("views").textContent=format(rows.length)+(rows.length===1?" reading":" readings");
    byId("progress").firstElementChild.style.width=100*n/answers(stack[0].rows)+"%";
    const log=byId("trail");
    log.replaceChildren();
    for(const step of stack) {
      const line=node(log,"div");
      line.className="line";
      node(line,"span",step.text);
      node(line,"b",format(answers(step.rows)));
    }
    log.scrollTop=log.scrollHeight;
    byId("restart").disabled=byId("undo").disabled=stack.length===1;
    byId("steps").hidden=n===1;
    byId("solved").hidden=n!==1;
    const alt=byId("alternatives");
    alt.replaceChildren();
    if(n===1){
      byId("solved").textContent="Identified · "+label(target);
      mark([],"All remaining readings have the same answer.");
      return;
    }
    suggestion=features.suggest(rows,goal());
    const {f,branches}=suggestion;
    const prompt=byId("suggestion");
    prompt.replaceChildren();
    node(prompt,"b",f.label);
    node(prompt,"p",branches.map(b=>b.value+" "+format(b.answers)).join(" · "));
    byId("highlight").textContent=f.indices.length===2?"Show pair":"Show position";
    guide();
    featureButtons(byId("cues"),features.cues(target));
    const patterns=features.patterns.map(p=>p.id==="coll" && byId("back").checked
      ? {...p,indices:[...new Set(target.collRefs)]} : p);
    featureButtons(byId("patterns"),patterns);
    mark();
    if(rows.length<=6) for(const s of rows) {
      const tile=node(alt,"div");
      node(tile,"b",s.name);
      paint(node(tile,"span"),s);
      node(tile,"span",s.cpName+" · "+bhGuideNames[s.bh]);
    }
  }
  function start(view) {
    target=view;
    byId("target").value=target.key;
    stack=[{text:"Starting set",rows:[...allowed]}];
    draw();
    analyse();
  }
  function caseList() {
    const chips=byId("custom"),choices=byId("choices");
    chips.replaceChildren();choices.replaceChildren();
    function toggle(key) {
      if(chosen.has(key))chosen.delete(key);else chosen.add(key);
      refresh();
    }
    for(const key of chosen)button(chips,model.byCase.get(key)[0].name+" ×",()=>toggle(key));
    const query=byId("search").value.trim().toLowerCase();
    const matches=cases.filter(s=>!chosen.has(s.key)&&s.name.toLowerCase().includes(query));
    for(const s of matches.slice(0,10))button(choices,"+ "+s.name,()=>toggle(s.key));
    if(matches.length>10)node(choices,"p","Search "+format(matches.length)+" cases");
  }
  function refresh() {
    const scope=byId("scope").value;
    const query=scope==="all"?{}:{eoName:"Oriented"};
    if(scope==="pll")query.family="Oriented";
    if(scope==="two")query.cpName="Solved";
    const constraints={};
    for(const [field,select] of Object.entries(selectors)) {
      if(select.value!=="")constraints[field]=["twist","edgeFlips"].includes(field)?Number(select.value):select.value;
    }
    const base=model.subset(constraints,model.subset(query));
    const unique=rows=>Array.from(new Map(rows.map(s=>[s.key,s])).values()).sort((a,b)=>sortNames(a.name,b.name));
    cases=unique(base);
    caseList();
    allowed=new Set(chosen.size?base.filter(s=>chosen.has(s.key)):base);
    const views=chosen.size?unique([...allowed]):cases;
    byId("summary").textContent="Filter cases · "+format(views.length)+" cases · "+format(allowed.size)+" readings"+
      (chosen.size?" · "+chosen.size+" selected":"");
    byId("empty").hidden=!!views.length;
    byId("study").hidden=!views.length;
    if(!views.length)return;
    options(byId("target"),views.map(s=>[s.key,s.name]));
    const next=allowed.has(target)?target:views.find(s=>s.key===target?.key)??views[0];
    start(next);
  }
  byId("random").onclick=()=>{
    const views=[...allowed].filter(s=>s.key!==target.key);
    const pool=views.length?views:[...allowed];
    start(pool[Math.floor(Math.random()*pool.length)]);
  };
  byId("target").onchange=e=>start(model.byCase.get(e.target.value).find(s=>allowed.has(s)));
  byId("back").onchange=e=>{
    const include=e.target.checked;
    for(const s of model.readings)s.stickers[6]=include?s.backTop:null;
    features=recognitionFeatures(include);
    if(allowed.size)start(target);
  };
  byId("goal").onchange=()=>{if(allowed.size)start(target);};
  byId("scope").onchange=refresh;
  byId("search").oninput=caseList;
  byId("clear-list").onclick=()=>{chosen.clear();refresh();};
  byId("reset-set").onclick=()=>{
    for(const select of Object.values(selectors))select.value="";
    chosen.clear();byId("search").value="";refresh();
  };
  byId("undo").onclick=()=>{stack.pop();analyse();};
  byId("restart").onclick=()=>start(target);
  byId("apply").onclick=()=>apply(suggestion.f);
  byId("highlight").onclick=()=>{first=null;highlight(suggestion.f);};
  options(byId("colour"),cubePalette.colours.map(c=>[c.name,c.name]));
  byId("colour").onchange=()=>{if(allowed.size){draw();analyse();}};
  for(const [field,title] of Object.entries(fields)){
    const select=node(node(byId("facets"),"label",title),"select");
    selectors[field]=select;
    const values=sorted(model.readings.map(s=>s[field]));
    options(select,[["","Any"],...values.map(v=>[v,displayName(field,v)])]);
    select.onchange=refresh;
  }
  target=model.readings.find(s=>s.name==="S 61"&&s.stickers[0]===4);
  refresh();
  byId("loading").hidden=true;
  byId("lab").hidden=false;
}
startLab();
