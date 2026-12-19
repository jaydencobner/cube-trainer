"use strict";

function fourLookSession(trainer) {
  let step, round, colour;
  const stage = () => trainer.stages[step];
  const items = new Map(trainer.cases.map(item => [item.name,item]));
  return {
    reset() {
      step = 0;
      round = 1;
      colour = null;
    },
    get colour() { return colour; },
    label(name) {
      const item = items.get(name);
      const alias = caseNicknames[trainer.id]?.[item.id];
      if (item.stage === "bh") {
        return alias || caseNicknames.bh?.[item.id.slice(3)] || bhGuideNames[item.label];
      }
      return alias ? item.label+" · "+alias : caseLabel(fourLookSources[item.stage],item.label);
    },
    pool() { return trainer.cases.filter(item => item.stage === stage()); },
    present(top) {
      colour = top;
      const current = stage().toUpperCase();
      byId("stage-label").textContent = "Round "+round+" · "+(step+1)+"/4 · "+current;
      byId("question").textContent = current === "BH" ? "Which BH pattern is this?" : "Which "+current+" case is this?";
      byId("next").textContent = "Try another "+current+" case";
    },
    advance() {
      if (++step < trainer.stages.length) return false;
      step = 0;
      round++;
      colour = null;
      return true;
    }
  };
}
