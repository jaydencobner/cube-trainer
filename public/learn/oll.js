"use strict";

function ollReading(item,view) {
  const [eo,co] = fourLLL.trainers;
  const corners = item.group === "Oriented" ? "Corners oriented" : caseLabel(co,item.group);
  const edges = caseLabel(eo,item.edges);
  const flipped = ["front","right","back","left"].filter((_,i) => !view.includes([1,5,7,3][i]));
  const position = flipped.length === 4 ? "All edges flipped" :
    flipped.length ? "Flipped on the " + flipped.join(" and ") : "All edges oriented";
  return {corners,edges,position};
}

function setupOLL(guide,trainer) {
  byId("learn-title").textContent = "Learn OLL recognition";
  byId("lesson-lead").textContent = "Find the corners first. Keep them in place and check which edges are flipped.";
  byId("lesson-cue").textContent = "A grey edge on top is flipped. Follow the same case through four angles.";
  guide.querySelector(".lesson-grid").hidden = true;
  const study = document.createElement("div");
  study.className = "zb-study";
  study.innerHTML = `<div class="zb-controls"><label>Corner orientation<select class="zb-picker"></select></label>
    <label>OLL case<select class="zb-picker"></select></label></div>
    <div class="zb-modes" role="group" aria-label="Visible stickers"></div>
    <div class="zb-angles" aria-live="polite"></div>`;
  guide.append(study);
  const [groups,cases] = study.querySelectorAll("select");
  for (const group of trainer.groups) groups.add(new Option(caseLabel(fourLLL.trainers[1],group),group));
  groups.value = trainer.group;
  groups.onchange = () => location.assign("trainer.html?trainer=oll&group="+encodeURIComponent(groups.value)+"#learn");
  for (const item of trainer.cases) cases.add(new Option(caseLabel(trainer,item.name),item.id));
  if (trainer.cases.some(c => c.id === params.get("case"))) cases.value = params.get("case");
  const cards = study.querySelector(".zb-angles");
  let mode = "Both";
  const controls = ["Both","CO only","EO only"].map(text => {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = text;
    button.onclick = () => { mode = text; draw(); };
    study.querySelector(".zb-modes").append(button);
    return button;
  });
  function draw() {
    const item = trainer.cases.find(c => c.id === cases.value);
    controls.forEach(b => b.setAttribute("aria-pressed",b.textContent === mode));
    cards.replaceChildren();
    for (let i=0;i<4;i++) {
      const view = item.views[i%item.views.length];
      const {corners,edges,position} = ollReading(item,view);
      const card = document.createElement("article");
      card.innerHTML = "<strong></strong><div></div><b></b><small></small><b></b>";
      card.querySelector("strong").textContent = i*90 + "°";
      const visible = view.filter(x => mode === "Both" || [1,3,5,7,10,13].includes(x) === (mode === "EO only"));
      createCube(trainer,card.querySelector("div"))(visible,{name:"Yellow"});
      const [first,second] = card.querySelectorAll("b");
      first.textContent = corners;
      card.querySelector("small").textContent = edges;
      second.textContent = position;
      cards.append(card);
    }
  }
  cases.onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set("case",cases.value);
    url.hash = "learn";
    history.replaceState(null,"",url);
    draw();
  };
  draw();
  if (location.hash === "#learn") guide.open = true;
}
