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
  const questions = ["Which OCLL case is this?", "Which CP case is this?", "Which BH pattern is this?"];
  const items = new Map(trainer.cases.map(item=>[item.name,item]));
  return {
    reset() {
      step = 0;
      round = 1;
      colour = current = null;
    },
    get colour() { return colour; },
    label(name,view) { return zbLabel(items.get(name),view); },
    pool() { return trainer.cases.filter(item=>item.stage===trainer.stages[step]); },
    pick(choose) {
      current ??= choose(zbRecognition.rounds);
      return current[step];
    },
    present(top) {
      colour = top;
      byId("stage-label").textContent = "Round "+round+" · "+(step+1)+"/3 · "+trainer.stages[step].toUpperCase();
      byId("question").textContent = questions[step];
      byId("next").textContent = "Retry this step";
    },
    advance() {
      if (++step < 3) return false;
      step = 0;
      round++;
      colour = current = null;
      return true;
    }
  };
}
