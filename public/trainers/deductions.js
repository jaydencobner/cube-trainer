"use strict";

// Colours are numbered from the near corner's two references, then their
// opposites. Corner positions run FR, RB, BL, LF. Edge positions run F,R,B,L.
const cornerOrders = {
  Solved:"0123", diag:"0321", HoF:"0213", HoR:"0132", HoB:"0231", HoL:"0312"
};

function cornerChecks(view,family,pairs) {
  const checks = pairs(view,family).map(p=>p.indices);
  const relation = ([a,b]) => "CAOA"[(view[a]-view[b]+4)%4];
  if (checks.every(pair=>relation(pair)==="A")) {
    const [[a,shared],[other,b]] = checks;
    if (family==="Pi") checks.push([2,7]);
    else if (family==="H") checks.push(view[3]===4 ? [2,5] : [0,2]);
    else if (shared===other) checks.push([a,b]);
  }
  return {checks,code:checks.map(relation).join("")};
}

// For an ascending F/R pair, the unused colours in ascending order give
// even parity except when F/R are opposite. Each reversal toggles parity.
function predictEdges(cp,front,right) {
  const rest = [0,1,2,3].filter(i=>i!==front && i!==right);
  const reasons = [];
  if (front>right) reasons.push("descending front and right");
  if (Math.abs(front-right)===2) reasons.push("opposite edge colours");
  if (["0213","0132","0321"].includes(cp.join(""))) reasons.push("odd corner order");
  if (reasons.length%2) rest.reverse();
  return {ep:[front,right,...rest],reasons};
}

function deductionTable(bh,pll) {
  const entries = new Map();
  const label = new Map(bh.cases.map(c=>[c.views[0][0]+","+c.views[0][3],c.name]));
  for (const [name,order] of Object.entries(cornerOrders)) {
    const cp = Array.from(order,Number);
    const rows = bh.cases.map(item => {
      const [front,,,right] = item.views[0];
      const {ep,reasons} = predictEdges(cp,front,right);
      const sequence = cp.map((base,i)=>label.get([(ep[i]-base+4)%4,(ep[(i+1)%4]-base+4)%4].join()));
      const perm = pll.cases.find(c=>c.views.some(v=>v[4]===name && v[1]===0 && v[0]===front && v[3]===right));
      return {sequence,ep,reasons,pll:perm?.name ?? "Skip"};
    });
    entries.set(name,{cp,rows});
  }
  return entries;
}
// First six values use the BH renderer. Keep CP, requested turn and the
// visible name in the recorded view. The case ID is always the hidden answer.
function deductionTrainer(bh, pll) {
  const cases = bh.cases.map(({id,name}) => ({id,name,views:[]}));
  const answers = new Map(cases.map(c => [c.name,c]));
  const patterns = new Map(bh.cases.map(c => [c.name,c.views]));
  for (const [cp,{rows}] of deductionTable(bh,pll)) {
    for (const {sequence} of rows) {
      for (let turn=1; turn<=3; turn++) {
        const target = answers.get(sequence[turn]);
        for (const view of patterns.get(sequence[0])) {
          const [front,a,b,right,twist=0,flips=0] = view;
          target.views.push([front,a,b,right,twist,flips,cp,turn,sequence[0]]);
        }
      }
    }
  }
  return {
    id:"bhd", revision:1, title:"BH deductions", cases, sides:bh.sides, fixed:bh.fixed,
    prompt:"Use the given corner permutation and the visible BH to predict the hidden pattern. Keep the top face up.",
    question:"Which BH will you see?"
  };
}

function deductionAngles(cp) {
  const cycle = ["HoF","HoL","HoB","HoR"];
  return cycle.includes(cp) ? cycle.map((_,i) => cycle[(cycle.indexOf(cp)+i)%4]) : Array(4).fill(cp);
}

if (typeof module !== "undefined") module.exports = {cornerOrders,cornerChecks,predictEdges,deductionTable,deductionTrainer,deductionAngles};
