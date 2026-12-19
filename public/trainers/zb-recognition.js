"use strict";

// Each round links three projections of one physical ZBLL view. Only the
// visible stickers are stored in each stage's timing record.
function buildZBRecognition({co,bh}) {
  const browser = typeof module === "undefined";
  const {corners,coll} = (browser ? buildCollData : require("./advanced.js").buildCollData)();
  const pairs = browser ? collPairs : require("./advanced.js").collPairs;
  const engine = (browser ? createLastLayer : require("./last-layer.js").createLastLayer)(coll,bh,pairs);
  const orders = browser ? cornerOrders : require("./deductions.js").cornerOrders;
  const cpNames = new Map(Object.entries(orders).map(([name,order])=>[order,name]));
  const groups = {
    ocll:[...co.cases.map(c=>c.name),"Solved"],
    cp:["Solved","diag","HoL","HoR","HoF","HoB"],
    bh:bh.cases.map(c=>c.name)
  };
  const cases = Object.entries(groups).flatMap(([stage,labels])=>labels.map(label=>({
    stage,label,id:stage+"-"+label.toLowerCase(),name:stage.toUpperCase()+" · "+label,views:[]
  })));
  const trainer = {
    id:"zb", revision:2, title:"Two-sided ZB recognition", stages:Object.keys(groups),
    summary:"Recognise OCLL, CP and BH on one ZBLL case.",
    prompt:"OCLL → CP → BH. Keep the same angle. Each correct answer reveals more stickers on the same cube.",
    format:coll.format, fixed:coll.fixed, sides:[...coll.sides,10,13], cases
  };
  const byId = new Map(cases.map(item=>[item.id,item]));
  const seen = new Map();
  function question(stage,label,stickers) {
    const view = [stage,...stickers];
    const key = view.join();
    const item = byId.get(stage+"-"+label.toLowerCase());
    const previous = seen.get(key);
    if (previous) {
      if (previous.item !== item) throw Error("Ambiguous ZB reading: "+key);
      return previous;
    }
    item.views.push(view);
    const result = {item,view};
    seen.set(key,result);
    return result;
  }
  const rounds = [];
  function prepare() {
    if (rounds.length) return;
    const build = browser ? buildZBLL : require("./zbll.js").buildZBLL;
    for (const item of build(corners,coll,pairs).cases) {
      const orientation = item.family === "Oriented" ? "Solved" : item.family;
      for (const view of item.views) {
        const {cp,pattern} = engine.readZBLL(view);
        const refs = pairs(view,item.family).flatMap(pair=>pair.indices);
        const cornersOnly = view.slice(0,8);
        rounds.push([
          question("ocll",orientation,cornersOnly.map(x=>x===4 ? x : null)),
          question("cp",cpNames.get(cp.join("")),cornersOnly.map((x,i)=>x===4 || refs.includes(i) ? x : null)),
          question("bh",pattern,view.slice(0,10))
        ]);
      }
    }
  }
  // Ordinary drills and the home menu need only the case labels.
  if (!browser) prepare();
  return {trainer,rounds,prepare,lookup:view=>seen.get(view.join()).item};
}
if (typeof module !== "undefined") module.exports = buildZBRecognition;
