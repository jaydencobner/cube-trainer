"use strict";

let caseNicknames = {};
function caseLabel(trainer, name, view) {
  const item = trainer.cases.find(c => c.name === name);
  const aliases = caseNicknames[trainer.id];
  const key = item && trainer.id === "bh" && view ? bhKey(item.id,view) : item?.id;
  const nickname = aliases?.[key] ?? aliases?.[item?.id];
  return nickname ? name + " · " + nickname : name;
}
