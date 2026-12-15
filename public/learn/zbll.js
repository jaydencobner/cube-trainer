"use strict";

const zbTrainers = Object.fromEntries(methods.flatMap(m => m.trainers).map(t => [t.id,t]));

const lastLayer = createLastLayer(zbTrainers.coll,zbTrainers.bh,collPairs);

function zbReading(item, view) {
  const {coll,bh,cp} = zbTrainers;
  const reading = lastLayer.readZBLL(view);
  const corner = caseLabel(coll,reading.coll);
  const detail = item.family === "Oriented"
    ? caseLabel(cp,lessons.cp.read([view[1],view[3],view[4],view[6]])[0])
    : collPairs(view,item.family).map(({indices:[a,b]}) => relation(view[a],view[b])).join(" → ");
  return {corner, detail, pattern:caseLabel(bh,reading.pattern,reading.view), bhView:reading.view};
}

function advancedSubsetPicker(trainer, selected, change) {
  const select = document.createElement("select");
  select.className = "zb-picker";
  select.setAttribute("aria-label",trainer.groupLabel);
  const groups = new Map();
  for (const item of trainer.cases) {
    if (groups.has(item.group)) continue;
    const option = document.createElement("option");
    option.value = item.group;
    option.textContent = item.family + " · " + caseLabel(trainer.id === "ollcp" ? zbTrainers.oll : zbTrainers.coll,item.group);
    groups.set(item.group,option);
    select.append(option);
  }
  select.value = selected;
  select.onchange = () => change(select.value);
  return select;
}

function fullSubsetPicker(drill,change) {
  const {oll,ollcp} = zbTrainers;
  const container = document.createElement("div");
  container.className = "zb-controls full-subsets";
  container.innerHTML = '<label>OLL<select class="zb-picker"></select></label><label>OLLCP<select class="zb-picker"></select></label>';
  const [shapes,subsets] = container.querySelectorAll("select");
  const current = drill.cases[0].oll;
  for (const group of ollcp.groups) shapes.add(new Option(caseLabel(oll,group),group));
  shapes.value = current;
  for (const c of ollcp.cases) if (c.group === current)
    subsets.add(new Option(caseLabel(ollcp,c.name),c.name));
  if (current === "OLL skip") subsets.add(new Option("OLLCP skip","OLLCP skip"));
  subsets.value = drill.group;
  shapes.onchange = () => change(ollcp.cases.find(c => c.group === shapes.value).name);
  subsets.onchange = () => change(subsets.value);
  return container;
}

function fullReading(item,view,reading = read1LLL(lastLayer,view)) {
  const {bh,ollcp,coll,cp} = zbTrainers;
  const corner = caseLabel(ollcp,item.group);
  const detail = item.family === "Oriented"
    ? caseLabel(cp,lessons.cp.read([view[1],view[3],view[4],view[6]])[0])
    : caseLabel(coll,reading.coll);
  return {corner,detail,pattern:caseLabel(bh,reading.pattern,reading.view),bhView:reading.view};
}

function setupZBLL(guide, trainer) {
  const full = trainer.id === "1lll";
  const title = trainer.id.toUpperCase();
  const step = full ? "OLLCP" : "COLL";
  const catalogue = zbTrainers[trainer.id];
  byId("learn-title").textContent = "Learn " + title + " recognition";
  byId("lesson-lead").textContent = "Choose a case and follow its BH pattern through four quarter turns.";
  byId("lesson-cue").hidden = !full;
  if (full) byId("lesson-cue").textContent = "Keep the OLLCP angle in mind. If an edge is flipped, read its colour on top.";
  guide.querySelector(".lesson-grid").hidden = true;
  const study = document.createElement("div");
  study.className = "zb-study";
  study.innerHTML = `<div class="zb-controls"><label>COLL subset</label><label>${title} case<select class="zb-picker"></select></label></div>
    <div class="zb-modes" role="group" aria-label="Visible stickers"></div>
    <div class="zb-angles" aria-live="polite"></div>`;
  guide.append(study);
  const select = study.querySelector("select");
  const cards = study.querySelector(".zb-angles");
  const wanted = params.get("case");
  if (full) {
    const controls = study.querySelector(".zb-controls");
    controls.firstElementChild.remove();
    controls.prepend(fullSubsetPicker(trainer,group =>
      location.assign("trainer.html?trainer=1lll&group=" + encodeURIComponent(group) + "#learn")));
    for (const item of trainer.cases) select.add(new Option(caseLabel(trainer,item.name),item.id));
  } else for (const group of catalogue.groups) {
    const section = document.createElement("optgroup");
    section.label = caseLabel(zbTrainers.coll,group);
    for (const item of zbTrainers.zbll.cases.filter(c => c.group === group))
      section.append(new Option(caseLabel(zbTrainers.zbll,item.name),item.id));
    select.append(section);
  }
  select.value = trainer.cases[0].id;
  if (trainer.cases.some(c => c.id === wanted)) select.value = wanted;
  if (!full) study.querySelector("label").append(advancedSubsetPicker(zbTrainers.zbll,trainer.group,
    group => location.assign("trainer.html?trainer=zbll&group=" + encodeURIComponent(group) + "#learn")));
  let mode = "Both";
  const deduce = full ? deductionStudy(study) : null;
  const modes = ["Both",step+" only","BH only"];
  if (full) modes.push("Deduce");
  const controls = modes.map(text => {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = text;
    button.onclick = () => { mode = text; draw(); };
    study.querySelector(".zb-modes").append(button);
    return button;
  });

  function draw() {
    const item = trainer.cases.find(c => c.id === select.value);
    controls.forEach(b => b.setAttribute("aria-pressed",b.textContent === mode));
    cards.replaceChildren();
    cards.hidden = mode === "Deduce";
    if (deduce) deduce(item,cards.hidden);
    if (cards.hidden) return;
    for (const [angle,view] of item.views.slice(0,4).entries()) {
      const {corner,detail,pattern,bhView} = full ? fullReading(item,view) : zbReading(item,view);
      const card = document.createElement("article");
      card.innerHTML = "<strong></strong><div></div><b></b><small></small><b></b>";
      card.querySelector("strong").textContent = angle*90 + "°";
      const {coll,bh} = zbTrainers;
      const refs = collPairs(view,item.family).flatMap(p => p.indices);
      const cornerView = view.slice(0,8).map((v,i) => v===4 || refs.includes(i) ? v : null);
      const [source,stickers] = mode === "BH only" ? [bh,bhView] :
        mode === "OLLCP only" ? [zbTrainers.ollcp,[...cornerView,...view.slice(8,12)]] :
        mode === "COLL only" ? [coll,cornerView] : [trainer,view];
      createCube(source,card.querySelector("div"))(stickers,{name:"Yellow"});
      const [first,second] = card.querySelectorAll("b");
      first.textContent = full ? corner : "COLL · " + corner;
      card.querySelector("small").textContent = detail;
      second.textContent = "BH · " + pattern;
      cards.append(card);
    }
  }
  select.onchange = () => {
    const url = new URL(location.href);
    const selected = catalogue.cases.find(c => c.id === select.value);
    url.searchParams.set("group",selected.group);
    url.searchParams.set("case",selected.id);
    url.hash = "learn";
    if (selected.group !== trainer.group) return location.assign(url);
    history.replaceState(null,"",url);
    draw();
  };
  draw();
  if (location.hash === "#learn") guide.open = true;
}
