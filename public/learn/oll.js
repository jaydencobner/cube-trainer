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

function ollcpReading(item,view) {
  const {coll,cp,oll} = zbTrainers;
  const v = view.slice(0,8);
  const reading = lastLayer.readOLLCP({v,top:view.slice(8).map(flip => flip ? null : 4)});
  const oriented = item.family === "Oriented";
  const [name,reason] = oriented ? lessons.cp.read([v[1],v[3],v[4],v[6]]) :
    subsetLesson(subsetTrainer(coll,item.family)).read(v);
  let cue = reason;
  let match;
  if (["OLL 53","OLL 54"].includes(item.group) && ["H2","H3"].includes(reading.coll)) {
    const pairs = [[0,2],[2,5],[5,7],[7,0]];
    const edge = pairs.findIndex(([a,b]) => v[a] === v[b]);
    match = pairs[edge];
    cue += ". The edge between the matching top corners is " +
      (reading.eo[edge] ? "flipped." : "oriented.");
  }
  if (name?.startsWith("Ho") && ["OLL 28","OLL 57"].includes(item.group)) {
    const edge = "FRBL".indexOf(name[2]);
    const flipped = reading.eo[edge];
    cue += " The headlights sit on " + (flipped ? "a flipped" : "an oriented") + " edge.";
    if (item.group === "OLL 28") {
      const next = reading.eo[(edge+1)%4];
      cue += " The next edge clockwise is " + (next ? "flipped." : "oriented.");
    }
  }
  return {
    match,
    corners:caseLabel(oll,item.group),
    edges:cue,
    position:oriented ? caseLabel(cp,name) : caseLabel(coll,reading.coll)
  };
}

function setupOLL(guide,trainer) {
  const cp = trainer.id === "ollcp";
  byId("learn-title").textContent = "Learn OLL recognition";
  byId("lesson-lead").textContent = "Find the corners first. Keep them in place and check which edges are flipped.";
  byId("lesson-cue").textContent = "A grey edge on top is flipped. Follow the same case through four angles.";
  if (cp) {
    byId("learn-title").textContent = "Learn OLLCP recognition";
    byId("lesson-lead").textContent = "Recognise the OLL, then compare the two pink pairs in order. Keep track of where they sit relative to the flipped edges.";
    byId("lesson-cue").textContent = "Numbers separated by / describe the same case seen from different angles.";
  }
  guide.querySelector(".lesson-grid").hidden = true;
  const study = document.createElement("div");
  study.className = "zb-study";
  study.innerHTML = `<div class="zb-controls"><label>${trainer.groupLabel}<select class="zb-picker"></select></label>
    <label>${trainer.id.toUpperCase()} case<select class="zb-picker"></select></label></div>
    <div class="zb-modes" role="group" aria-label="Visible stickers"></div>
    <div class="zb-angles" aria-live="polite"></div>`;
  guide.append(study);
  const [groups,cases] = study.querySelectorAll("select");
  for (const group of trainer.groups) groups.add(new Option(caseLabel(cp ? zbTrainers.oll : fourLLL.trainers[1],group),group));
  groups.value = trainer.group;
  groups.onchange = () => location.assign("trainer.html?trainer="+trainer.id+"&group="+encodeURIComponent(groups.value)+"#learn");
  for (const item of trainer.cases) cases.add(new Option(caseLabel(trainer,item.name),item.id));
  if (trainer.cases.some(c => c.id === params.get("case"))) cases.value = params.get("case");
  const cards = study.querySelector(".zb-angles");
  let mode = "Both";
  const modes = cp ? ["Both","OLL only","First look","Second look"] : ["Both","CO only","EO only"];
  if (cp && ["OLL 53","OLL 54"].includes(trainer.group)) modes.push("Matching pair");
  const controls = modes.map(text => {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = text;
    button.onclick = () => { mode = text; draw(); };
    study.querySelector(".zb-modes").append(button);
    return button;
  });
  function draw() {
    const item = trainer.cases.find(c => c.id === cases.value);
    const hasMatch = modes.includes("Matching pair") && ollcpReading(item,item.views[0]).match;
    if (!hasMatch && mode === "Matching pair") mode = "Both";
    controls.forEach(b => {
      b.hidden = b.textContent === "Matching pair" && !hasMatch;
      b.setAttribute("aria-pressed",b.textContent === mode);
    });
    cards.replaceChildren();
    for (let i=0;i<4;i++) {
      const view = item.views[i%item.views.length];
      const {corners,edges,position,match} = cp ? ollcpReading(item,view) : ollReading(item,view);
      const card = document.createElement("article");
      card.innerHTML = "<strong></strong><div></div><b></b><small></small><b></b>";
      card.querySelector("strong").textContent = i*90 + "°";
      if (cp) {
        const diagram = card.querySelector("div");
        const visible = mode === "OLL only" ? view.map((x,j) => j<8 && x!==4 ? null : x) : view;
        createCube(trainer,diagram)(visible,{name:"Yellow"});
        if (["First look","Second look","Matching pair"].includes(mode)) {
          const indices = mode === "Matching pair" ? match :
            collPairs(view,item.family)[mode === "First look" ? 0 : 1].indices;
          const paths = diagram.querySelectorAll("path");
          for (const index of indices) paths[trainer.sides[index]].style.fill = "#ff32da";
        }
      } else {
        const visible = view.filter(x => mode === "Both" || [1,3,5,7,10,13].includes(x) === (mode === "EO only"));
        createCube(trainer,card.querySelector("div"))(visible,{name:"Yellow"});
      }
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
