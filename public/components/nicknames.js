"use strict";

let caseNicknames = {};
function caseLabel(trainer, name) {
  const item = trainer.cases.find(c => c.name === name);
  const nickname = item && caseNicknames[trainer.id]?.[item.id];
  return nickname ? name + " · " + nickname : name;
}
