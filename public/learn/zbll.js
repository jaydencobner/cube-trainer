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

function setupZBLL(guide, trainer) {
  byId("learn-title").textContent = "Learn ZBLL recognition";
  byId("lesson-lead").textContent = "Choose a case and follow its BH pattern through four quarter turns.";
  byId("lesson-cue").hidden = true;
  guide.querySelector(".lesson-grid").hidden = true;
  const study = document.createElement("div");
  study.className = "zb-study";
  study.innerHTML = `<div class="zb-controls"><label>COLL subset</label><label>ZBLL case<select class="zb-picker"></select></label></div>
    <div class="zb-modes" role="group" aria-label="Visible stickers"></div>
    <div class="zb-angles" aria-live="polite"></div>`;
  guide.append(study);
  const select = study.querySelector("select");
  const cards = study.querySelector(".zb-angles");
  const wanted = params.get("case");
  for (const group of zbTrainers.zbll.groups) {
    const section = document.createElement("optgroup");
    section.label = caseLabel(zbTrainers.coll,group);
    for (const item of zbTrainers.zbll.cases.filter(c => c.group === group))
      section.append(new Option(caseLabel(zbTrainers.zbll,item.name),item.id));
    select.append(section);
  }
  select.value = trainer.cases[0].id;
  if (trainer.cases.some(c => c.id === wanted)) select.value = wanted;
  study.querySelector("label").append(advancedSubsetPicker(zbTrainers.zbll,trainer.group,
    group => location.assign("trainer.html?trainer=zbll&group=" + encodeURIComponent(group) + "#learn")));
  let mode = "Both";
  const controls = ["Both","COLL only","BH only"].map(text => {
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
    for (const view of item.views.slice(0,4)) {
      const {corner,detail,pattern,bhView} = zbReading(item,view);
      const card = document.createElement("article");
      card.innerHTML = "<strong></strong><div></div><b></b><small></small><b></b>";
      card.querySelector("strong").textContent = view[10]*90 + "°";
      const {coll,bh} = zbTrainers;
      const refs = collPairs(view,item.family).flatMap(p => p.indices);
      const cornerView = view.slice(0,8).map((v,i) => v===4 || refs.includes(i) ? v : null);
      const [source,stickers] = mode === "BH only" ? [bh,bhView] :
        mode === "COLL only" ? [coll,cornerView] : [trainer,view];
      createCube(source,card.querySelector("div"))(stickers,{name:"Yellow"});
      const [first,second] = card.querySelectorAll("b");
      first.textContent = "COLL · " + corner;
      card.querySelector("small").textContent = detail;
      second.textContent = "BH · " + pattern;
      cards.append(card);
    }
  }
  select.onchange = () => {
    const url = new URL(location.href);
    const selected = zbTrainers.zbll.cases.find(c => c.id === select.value);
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
