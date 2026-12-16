"use strict";

const trainerId = params.get("trainer");
const method = methods.find(item => item.trainers.some(t => t.id === trainerId));
if (trainerId === "ep") location.replace("trainer.html?trainer=pll&group=Solved" + (location.hash || ""));
else if (!method) location.replace("index.html");
else {
  const trainer = method.trainers.find(t => t.id === trainerId);
  document.title = trainer.title + " | " + method.title + " | Cube Trainer";
  const back = byId("home");
  back.href = "index.html?method=" + method.id;
  back.textContent = "← " + method.title;
  back.hidden = false;
  const drill = {...subsetTrainer(trainer, params.get("group"))};
  if (trainer.id === "bh") {
    const modes = [...bhCorners,"Twisted","Mixed"];
    const mode = Math.max(0, modes.indexOf(params.get("group")));
    const options = [...bhEdges,"Mixed"];
    const flips = Math.max(0,options.findIndex((_,i) => String(i) === params.get("edges")));
    drill.edgeQuery = "&edges=" + flips;
    const nav = byId("bh-edges");
    nav.hidden = false;
    options.forEach((label,i) => {
      const link = document.createElement("a");
      link.href = "trainer.html?trainer=bh&group=" + encodeURIComponent(modes[mode]) + "&edges=" + i;
      link.textContent = label;
      if (i === flips) link.setAttribute("aria-current","page");
      nav.append(link);
    });
    drill.groups = modes;
    drill.group = modes[mode];
    drill.groupLabel = "Corner orientation";
    drill.cases = trainer.cases.map(item => ({...item, views:item.views.filter(v =>
      (flips === 4 || (v[5] ?? 0) === flips) &&
      (mode === 4 || (mode === 3 ? !!v[4] : (v[4] ?? 0) === mode)))}));
  }
  if (drill.groups && !["zbll","ollcp","1lll"].includes(trainer.id)) {
    const nav = byId("subset");
    nav.hidden = false;
    nav.setAttribute("aria-label", drill.groupLabel);
    for (const group of drill.groups) {
      const link = document.createElement("a");
      link.href = "trainer.html?trainer=" + trainerId + "&group=" + encodeURIComponent(group) + (drill.edgeQuery ?? "");
      link.textContent = group === "Solved" ? "Corners solved" : group;
      if (group === drill.group) link.setAttribute("aria-current","page");
      nav.append(link);
    }
  }
  function start(user) {
    caseNicknames = user?.nicknames ?? {};
    if (user) {
      const link = byId("nickname-link");
      link.href = "account.html?trainer=" + (trainer.id === "bhd" ? "bh" : trainer.id) + (drill.group ? "&group=" + encodeURIComponent(drill.group) : "") + (drill.edgeQuery ?? "") + "#nicknames";
      link.hidden = false;
    }
    if (["zbll","ollcp","1lll"].includes(trainer.id)) {
      const nav = byId("subset");
      nav.hidden = false;
      nav.setAttribute("aria-label",trainer.groupLabel);
      const chooseGroup = group => location.assign("trainer.html?trainer="+trainer.id+"&group="+encodeURIComponent(group));
      if (trainer.id === "1lll") nav.append(fullSubsetPicker(drill,chooseGroup));
      else nav.append(advancedSubsetPicker(trainer,drill.group,chooseGroup));
      const parent = trainer.id === "1lll" ? zbTrainers.ollcp : trainer.id === "ollcp" ? zbTrainers.oll : zbTrainers.coll;
      drill.question = caseLabel(parent,drill.group) + " · Which " + trainer.id.toUpperCase() + " case?";
    }
    initialiseTrainer(drill);
  }
  if (profileRequest) profileRequest.then(start);
  else start(null);
}

