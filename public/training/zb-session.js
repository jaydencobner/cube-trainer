"use strict";

function zbLabel(item,view) {
  const custom = caseNicknames.zb?.[item.id];
  if (item.stage === "bh") {
    const id = item.label.toLowerCase();
    const twist = view.slice(3,6).indexOf(4);
    return custom || caseNicknames.bh?.[bhKey(id,[0,0,0,0,twist])] ||
      caseNicknames.bh?.[id] || bhGuideNames[item.label];
  }
  const source = item.stage === "ocll" ? fourLookSources.co : fourLookSources.cp;
  return custom || caseLabel(source,item.label);
}

function zbReason(view) {
  const item = zbRecognition.lookup(view);
  if (item.stage === "ocll") {
    if (item.label === "Solved") return "All four corners show the top colour on top. Continue with PLL corner recognition."
    const markers = zbRecognition.trainer.sides.filter((_,i)=>view[i+1]===4);
    return lessons.co.read(markers)[1];
  }
  if (item.stage === "cp") {
    if (item.label === "Solved") return "Untwist the corners in place. Every face has matching corners.";
    if (item.label === "diag") return "Untwist the corners in place. Every face has opposite corner colours.";
    const side = {HoL:"left",HoR:"right",HoF:"front",HoB:"back"}[item.label];
    return "Imagine untwisting the corners in place. The headlights are on the "+side+".";
  }
  const near = view.slice(3,6);
  const twist = near.indexOf(4);
  const [code,reason] = readBH([view[9],near[(twist+1)%3],near[(twist+2)%3],view[10]]);
  return bhCorners[twist]+" · "+reason.replace(code,()=>zbLabel(item,view));
}

function zbSession(trainer) {
  zbRecognition.prepare();
  let step, round, colour, current;
  let rounds, steps, pools;
  const questions = ["Which OCLL case is this?", "Which CP case is this?", "Which BH pattern is this?"];
  const items = new Map(trainer.cases.map(item=>[item.name,item]));
  return {
    filters(selected,makeChoices,refresh) {
      return zbFilters(trainer,selected,makeChoices,refresh,config=>{
        ({rounds,steps,pools} = config);
      });
    },
    reset() {
      step = 0;
      round = 1;
      colour = current = null;
    },
    get colour() { return colour; },
    label(name,view) { return zbLabel(items.get(name),view); },
    pool() { return pools[steps[step]]; },
    pick(choose) {
      current ??= choose(rounds);
      return current[steps[step]];
    },
    present(top) {
      colour = top;
      byId("stage-label").textContent = "Round "+round+" · "+(step+1)+"/"+steps.length+" · "+trainer.stages[steps[step]].toUpperCase();
      byId("question").textContent = questions[steps[step]];
      byId("next").textContent = "Retry this step";
    },
    advance() {
      if (++step < steps.length) return false;
      step = 0;
      round++;
      colour = current = null;
      return true;
    }
  };
}

function zbFilters(trainer,selected,makeChoices,refresh,configure) {
  const root = byId("zb-options");
  root.hidden = false;
  const sections = [];
  const angles = new Set();
  const angleRows = [];
  const families = trainer.cases.filter(c=>c.stage==="ocll");
  function element(parent,tag,className,text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }
  function section(title,options,selection,parent=root) {
    const group = element(parent,"div","group");
    const header = element(group,"div","group-title");
    element(header,"h3","",title);
    const count = element(header,"span","muted");
    const toggle = element(header,"button","secondary");
    const grid = element(group,"div","choices");
    makeChoices(grid,options,selection,()=>{});
    const chosen = () => options.filter(o=>selection.has(o.name));
    toggle.onclick = () => {
      const all = chosen().length === options.length;
      for (const option of options) {
        if (all) selection.delete(option.name);
        else selection.add(option.name);
      }
      refresh();
    };
    sections.push(()=>{
      const n = chosen().length;
      count.textContent = n+" / "+options.length;
      toggle.textContent = n===options.length ? "Clear" : "All";
      options.forEach((o,i)=>grid.children[i].setAttribute("aria-pressed",selection.has(o.name)));
    });
    return {group,grid};
  }
  const label = item=>zbLabel(item,item.views[0]);
  section("OCLL",families.map(item=>({name:item.name,label:label(item)})),selected);
  const details = element(root,"details","zb-filter-angles");
  const summary = element(details,"summary","");
  const angleKeys = new Map();
  for (const item of families) {
    const options = item.views.map((view,i)=>{
      const name = item.id+"-"+i;
      angles.add(name);
      angleKeys.set(view,name);
      return {name,label:String(i+1)};
    });
    if (options.length===1) continue;
    const {group,grid} = section(label(item),options,angles,details);
    grid.className = "choices zb-views";
    const paint = item.views.map((v,i)=>{
      const button = grid.children[i];
      button.setAttribute("aria-label",label(item)+" angle "+(i+1));
      return createCube(trainer,element(button,"span","zb-mini"));
    });
    angleRows.push({group,item,paint});
  }
  const cp = trainer.cases.filter(c=>c.stage==="cp");
  section("CP",cp.map(item=>({name:item.name,label:label(item)+(item.label==="Solved"?" (2GLL)":"")})),selected);
  const bh = trainer.cases.filter(c=>c.stage==="bh");
  const bhSection = section("BH · pick at least 2",bh.map(item=>({name:item.name,label:label(item)})),selected);
  const enabled = view=>angles.has(angleKeys.get(view));
  const settings = ()=>({angles:families.filter(c=>selected.has(c.name)).flatMap(c=>c.views.filter(enabled).map(v=>angleKeys.get(v)))});
  return {
    settings,
    update(colour) {
      sections.forEach(render=>render());
      const active = families.filter(c=>selected.has(c.name));
      const missing = active.find(c=>!c.views.some(enabled));
      for (const {group,item,paint} of angleRows) {
        group.hidden = !selected.has(item.name);
        if (!group.hidden) paint.forEach((draw,i)=>draw(item.views[i],colour));
      }
      summary.textContent = "Viewing angles · "+settings().angles.length+" / "+active.reduce((n,c)=>n+c.views.length,0);
      details.hidden = !active.some(c=>c.views.length>1);
      const pools = [active,cp.filter(c=>selected.has(c.name)),bh.filter(c=>selected.has(c.name))];
      const steps = [0,1,2].filter(i=>pools[i].length>1);
      const rounds = zbRecognition.rounds.filter(r=>enabled(r[0].view) && r.every(q=>selected.has(q.item.name)));
      configure({rounds,pools,steps});
      const error = !active.length ? "Select at least one OCLL." :
        missing ? "Select an angle for "+label(missing)+"." :
        !pools[1].length ? "Select at least one CP." :
        pools[2].length<2 ? "Select at least two BH patterns." :
        new Set(rounds.map(r=>r[2].item)).size<2 ? "Choose two available BH patterns." : "";
      const preview = rounds[0];
      const twist = new Set(rounds.map(r=>r[2].view.slice(3,6).indexOf(4)));
      bh.forEach((item,i)=>{
        const button = bhSection.grid.children[i];
        const text = twist.size===1 ? zbLabel(item,preview[2].view) :
          caseNicknames.zb?.[item.id] || caseNicknames.bh?.[item.label.toLowerCase()] || bhGuideNames[item.label];
        button.replaceChildren(button.children[0],text);
      });
      return {ready:!error,hint:error || "Practising "+steps.map(i=>trainer.stages[i].toUpperCase()).join(" → ")+". Single choices are skipped.",
        view:preview?.[steps[0] ?? 0].view ?? active[0]?.views[0] ?? families[0].views[0]};
    }
  };
}
