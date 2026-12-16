"use strict";

let caseNicknames = {};
const casesByName = new WeakMap();
function caseLabel(trainer, name, view) {
  if (!casesByName.has(trainer)) casesByName.set(trainer,new Map(trainer.cases.map(c => [c.name,c])));
  const item = casesByName.get(trainer).get(name);
  const aliases = caseNicknames[trainer.id === "bhd" ? "bh" : trainer.id];
  const key = item && trainer.id === "bh" && view ? bhKey(item.id,view) : item?.id;
  const nickname = aliases?.[key] ?? aliases?.[item?.id] ??
    (item?.zbId ? caseNicknames.zbll?.[item.zbId] : undefined);
  return nickname ? name + " · " + nickname : name;
}
