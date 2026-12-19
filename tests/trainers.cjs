// Run with node tests/trainers.cjs. Exercise the static pages without dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
class Element {
  children = [];
  style = { setProperty() {} };
  classList = { add() {} };
  append(...items) {
    this.children.push(...items);
    this.firstChild = { textContent: this.children[0] };
  }
  addEventListener(event, callback) { this[event] = callback; }
  replaceChildren() { this.children = []; }
  setAttribute() {}
  querySelector() { return new Element(); }
  querySelectorAll() { return []; }
  get firstElementChild() { return new Element(); }
  removeAttribute() {}
  focus() {}
}

function page(url, deterministic = false) {
  const [file, query] = url.split("?");
  const search = query ? "?" + query : "";
  const html = fs.readFileSync("public/" + (file || "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)]
    .map(([, path]) => fs.readFileSync("public/" + path, "utf8"));
  const nodes = {};
  for (const [, id, attrs] of html.matchAll(/ id="([^"]+)"([^>]*)>/g)) {
    nodes[id] = new Element();
    nodes[id].hidden = attrs.includes("hidden");
  }
  if (nodes.cube) Object.defineProperty(nodes.cube, "innerHTML", {
    set(svg) {
      for (const [, id] of svg.matchAll(/ id="([^"]+)"/g)) nodes[id] = new Element();
    },
  });
  const document = Object.assign(new Element(), {
    hasFocus: () => true, getElementById: id => nodes[id], createElement: () => new Element(),
  });
  let clock = 100;
  const context = vm.createContext({ document, location: { search, replace(url) { this.redirect = url; } }, window: new Element(), URLSearchParams,
    crypto: require("node:crypto"), navigator: {}, performance: { timeOrigin: 100000, now: () => clock },
    requestAnimationFrame: fn => fn() });
  if (deterministic) vm.runInContext("Math.random = () => 0", context);
  for (const script of scripts) vm.runInContext(script, context);
  if (context.location.redirect) return { redirect:context.location.redirect };
  if (file === "trainer.html") {
    vm.runInContext(`
      for (const c of method.trainers.find(t => t.id === trainerId).cases) {
        for (const view of c.views) for (const colour of cubePalette.colours) {
          const [answer, why] = recognise(trainerId, view, colour.name);
          if (answer !== c.name || why.includes("undefined")) throw Error(c.name + " " + view + " " + answer);
        }
      }
    `, context);
  }
  return { nodes, document, expected:step=>vm.runInContext("zbRecognition.rounds[0]",context).find(q=>q.item.stage.toUpperCase()===step).item.name, advance: ms => clock += ms, data: vm.runInContext("fundamentals", context) };
}

async function run() {
  const home = page("").nodes;
  assert.equal(home.menu.hidden, false);
  assert.equal(home.methods.children.length,2);
  for (const id of ["pll","coll","zbll","oll","ollcp","1lll","ep","bhd"]) {
    assert.equal(page("trainer.html?trainer="+id).redirect,"index.html?method=fundamentals");
  }
  const route = "index.html?method=fundamentals";
  assert.equal(home.methods.children[0].open, false);
  const group = page(route);
  const dropdown = group.nodes.methods.children[0];
  assert.equal(dropdown.open, true);
  assert.equal(dropdown.children[0].textContent, "Fundamentals");
  const cards = dropdown.children.slice(1);
  assert.deepEqual(cards.map(c => c.href), ["eo","co","cp","aoc","bh","4lll"].map(id => "trainer.html?trainer=" + id));
  for (const card of cards) {
    const { nodes, document, advance } = page(card.href);
    assert.equal(nodes.home.href, route);
    assert.equal(nodes.drill.hidden, false);
    await nodes.start.click();
    advance(950);
    document.keydown({ key: "1", type: "keydown", timeStamp: 947 });
    assert.match(nodes.times.textContent, /^Last 0\.847 s/);
    assert.match(nodes.score.textContent, /\/ 1 correct/);
    if (!nodes.next.hidden) nodes.next.click();
    nodes.settings.click();
    assert.equal(nodes.setup.hidden, false);
  }

  const experimental = home.methods.children[1];
  assert.equal(experimental.children[0].textContent,"Experimental");
  assert.equal(experimental.children[2].href,"recognition.html");
  const zbDrill = page(experimental.children[1].href,true);
  const z = zbDrill.nodes;
  await z.start.click();
  for (const [step,count] of [["OCLL",8],["CP",6],["BH",12]]) {
    assert.equal(z.answers.children.length,count);
    assert.ok(z.question.textContent.includes(step));
    const before = z["cube-description"].textContent;
    const submit = i => {
      zbDrill.advance(100);
      zbDrill.document.keydown({key:"1234567890-="[i],type:"keydown"});
    };
    // Deterministic selection uses the first linked round on every retry.
    const expected = z.answers.children.findIndex(b=>b.value===zbDrill.expected(step));
    assert.ok(expected>=0);
    submit((expected+1)%count);
    assert.equal(z.next.hidden,false);
    z.next.click();
    assert.equal(z["cube-description"].textContent,before);
    submit(expected);
  }
  assert.equal(z["stage-label"].textContent,"Round 2 · 1/3 · OCLL");
  z.settings.click();
  const [orientation,angles,permutation,patterns] = z["zb-options"].children;
  for (const section of [orientation,permutation,patterns]) section.children[0].children[2].onclick();
  assert(z.start.disabled);
  orientation.children[1].children[2].click(); // H
  permutation.children[1].children[0].click(); // Solved
  const hAngles = angles.children[3].children[1].children;
  assert.equal(hAngles.length,2);
  hAngles[1].click();
  patterns.children[1].children[0].click();
  assert(z.start.disabled);
  patterns.children[1].children[1].click();
  assert(!z.start.disabled);
  hAngles[0].click();
  assert(z.start.disabled);
  hAngles[0].click();
  await z.start.click();
  assert.equal(z["stage-label"].textContent,"Round 1 · 1/1 · BH");
  assert.deepEqual(z.answers.children.map(b=>b.value),["BH · CsC","BH · AsA"]);
  const sequence = page("trainer.html?trainer=4lll", true);
  await sequence.nodes.start.click();
  const press = key => {
    sequence.advance(100);
    sequence.document.keydown({key,type:"keydown"});
  };
  for (const [step,count] of [["EO",3],["CO",7],["CP",5],["BH",11]]) {
    const {question, answers, next} = sequence.nodes;
    assert.equal(question.textContent,step === "BH" ? "Which BH pattern is this?" : "Which "+step+" case is this?");
    assert.equal(answers.children.length,count);
    if (step === "BH") assert.deepEqual(answers.children.map(b=>b.children[0]),
      ["Zebra","Poles","X-ray","Lion","Rhino","Ladder","Rope","Lightning","Rain","Loop","Ring"]);
    press("2");
    assert.equal(next.hidden,false);
    next.click();
    assert.equal(question.textContent,step === "BH" ? "Which BH pattern is this?" : "Which "+step+" case is this?");
    press(step === "EO" ? "2" : "1");
  }
  assert.equal(sequence.nodes["stage-label"].textContent,"Round 2 · 1/4 · EO");

  const aoc = cards[3];
  assert.equal(aoc.href, "trainer.html?trainer=aoc");
  const drill = page(aoc.href);
  assert.equal(drill.nodes.colours.children.length,3);
  await drill.nodes.start.click();
  assert.deepEqual(drill.nodes.answers.children.map(b => b.children[0]), ["ADJ","OPP","CORRECT"]);
  drill.document.keydown({key:"2",type:"keydown",timeStamp:947});
  assert.match(drill.nodes.times.textContent, /0.847 s/);
  const { methods, cubePalette, stickerColours } = require("../public/trainers/catalogue.js");
  const trainer = methods[0].trainers.find(t => t.id === "aoc");
  for (const top of cubePalette.colours) for (const c of trainer.cases) for (const view of c.views) {
    const paints = stickerColours(trainer,view,top.name);
    assert.equal(paints.length,2);
    assert.ok(paints.every(p => p.name !== top.name));
    const [a,b] = paints.map(p => cubePalette.colours.indexOf(p));
    assert.equal(c.name, a === b ? "CORRECT" : (a ^ b) === 1 ? "OPP" : "ADJ");
  }

  const [eo, co, cp] = group.data.trainers;
  const bh = methods[0].trainers.find(t => t.id === "bh");
  const labels = new Map();
  const rel = (a,b) => ["C","A","O","A"][(a-b+4)%4];
  for (const item of bh.cases) for (const v of item.views) {
    const [a,b,c,d] = v;
    assert.notEqual(a,d);
    const straight = rel(a,b)+"s"+rel(d,c);
    const cross = rel(a,c)+"x"+rel(d,b);
    assert.equal(item.name, straight === "AsA" && cross !== "CxC" ? cross : straight);
    if (v.length === 4) labels.set(v.join(), item.name);
    for (const top of cubePalette.colours) {
      const paints = stickerColours(bh,v,top.name);
      for (const i of [0,3,6,7,8]) assert.equal(paints[i],null);
      const f = v[5] & 1, r = v[5] & 2;
      for (const i of [f ? 10 : 1,4,r ? 13 : 5]) assert.equal(paints[i],top);
      const [up,front,right] = [[2,11,14],[11,14,2],[14,2,11]][v[4] ?? 0];
      assert.equal(paints[up],top);
      assert.deepEqual([f ? 1 : 10,front,right,r ? 5 : 13].map(i => paints[i]),v.slice(0,4).map(i => cubePalette.colours[cubePalette.rings[top.name][i]]));
    }
  }
  assert.equal(labels.size,48);
  const {bhKey} = require("../public/trainers/catalogue.js");
  assert.equal(new Set(bh.cases.flatMap(c => c.views.map(v => bhKey(c.id,v)))).size,144);
  assert.equal(new Set(bh.cases.flatMap(c => c.views.map(v =>
    stickerColours(bh,v,"Yellow").map(p => p?.name).join()))).size,576);
  for (const item of bh.cases) for (const v of item.views) {
    const mirror = v.slice(0,4).reverse().map(i => (5-i)%4);
    assert.equal(labels.get(mirror.join()), [...item.name].reverse().join(""));
  }
  const four = methods[0].trainers.find(t => t.id === "4lll");
  for (const item of four.cases.filter(c=>c.stage === "bh")) {
    for (const view of item.views) {
      assert.equal(view.length,5);
      assert.notEqual(item.label,"CsC");
      assert.deepEqual(stickerColours(four,view,"Yellow"),stickerColours(bh,view.slice(1,5),"Yellow"));
    }
  }
  const [pll, coll] = methods[1].trainers;
  const { subsetTrainer, collPairs } = require("../public/trainers/advanced.js");
  assert.equal(pll.cases.length,21);
  assert.equal(coll.cases.length,42);
  for (const trainer of [pll, coll]) for (const group of trainer.groups) {
    const subset = subsetTrainer(trainer,group);
    assert.ok(subset.cases.length >= 2 && subset.cases.length <= 12);
    if (trainer === pll) {
      const seen = new Set();
      for (const item of subset.cases) for (const view of item.views) {
        const key = view.slice(0,4).join();
        assert(labels.has(key) && !seen.has(key));
        seen.add(key);
        if (group === "Solved") assert(["H","Z","Ua","Ub"].includes(item.name));
      }
      assert.equal(seen.size,group === "Solved" ? 44 : 48);
    }
  }
  for (const top of cubePalette.colours) {
    const seen = new Set();
    for (const item of coll.cases) for (const view of item.views) {
      const paints = stickerColours(coll,view,top.name);
      const pairs = collPairs(view, item.group);
      const refs = new Set(pairs.flatMap(p => p.indices));
      assert([3,4].includes(refs.size));
      for (const i of refs) assert([0,1,2,3].includes(view[i]));
      assert.equal(paints.filter(p => p && p.name !== top.name).length,refs.size);
      for (const i of [1,3,4,5,7]) assert.equal(paints[i].name,top.name);
      const key = paints.map(p => p?.name).join();
      assert(!seen.has(key),item.name);
      seen.add(key);
    }
    assert.equal(seen.size,644);
  }
  // Verify both looks in SVG coordinates for each angle.
  const masks = new Set();
  const angleCodes = new Map();
  for (const item of coll.cases) for (const v of item.views) {
    const pairs = collPairs(v, item.group);
    masks.add(JSON.stringify(pairs.map(p => p.indices)));
    if (item.group === "Pi") {
      const expected = {
        "11":[[2,8],[0,6]], "14":[[0,2],[6,8]],
        "9,12,14":[[0,6],[2,8]], "9,11,12":[[6,8],[0,2]],
      };
      const markers = [9,11,12,14].filter(i => v[coll.sides.indexOf(i)] === 4);
      assert.deepEqual(pairs.map(p => p.indices.map(i => coll.sides[i])),expected[markers.join()]);
      const code = pairs.map(({indices:[a,b]}) => rel(v[a],v[b])).join("");
      assert.equal(code,["CO","AA","OO","AA","CC","OC"][Number(item.name.slice(2))-1]);
      if (code === "AA") {
        const vertical = v[2] === v[7];
        assert.notEqual(vertical,v[0] === v[5]);
        assert.equal(vertical === (markers.length === 1 ? markers[0] === 11 : markers.includes(14)),item.name === "Pi2");
      }
      continue;
    }
    if (item.group === "H") {
      const refs = pairs.map(p => p.indices.map(i => coll.sides[i]));
      assert.deepEqual(refs, v[4] === 4 ? [[2,8],[0,6]] : [[0,2],[6,8]]);
      const code = pairs.map(({indices:[a,b]}) => rel(v[a],v[b])).sort().join("");
      assert.equal(code, {H1:"OO",H2:"AA",H3:"CO",H4:"CC"}[item.name]);
      continue;
    }
    if (item.group === "Oriented") {
      assert.deepEqual(pairs.map(p => p.indices.map(i => coll.sides[i])),[[9,11],[14,12]]);
      const cpCase = cp.cases.find(c => c.views.some(u => u.join() === [v[1],v[3],v[4],v[6]].join()));
      assert.ok(cpCase);
      assert.equal(cpCase.name === "diag",item.name === "Diag");
      continue;
    }
    if (item.group === "L") {
      const expected = {"9,12":[[0,8],[8,11]], "14":[[2,6],[6,12]],
        "":[[8,0],[0,14]], "11":[[2,6],[6,9]]};
      const markers = [9,11,12,14].filter(i => v[coll.sides.indexOf(i)] === 4);
      assert.deepEqual(pairs.map(p => p.indices.map(i => coll.sides[i])),expected[markers.join()]);
    } else {
      // Independent SVG coordinates for both looks at each oriented corner.
      const expected = {
        Sune: {0:[[6,8],[8,14]], 6:[[8,2],[2,9]], 8:[[0,2],[2,12]], 2:[[6,0],[0,11]]},
        Antisune: {8:[[6,0],[0,11]], 6:[[0,2],[2,12]], 0:[[8,2],[2,9]], 2:[[6,8],[8,14]]},
        T: {"0,6":[[8,2],[2,9]], "6,8":[[0,2],[2,12]], "2,8":[[6,0],[0,11]], "0,2":[[6,8],[8,14]]},
        U: {"0,6":[[8,2],[2,9]], "6,8":[[0,2],[2,12]], "2,8":[[6,0],[0,11]], "0,2":[[6,8],[8,14]]},
      }[item.group];
      const oriented = [0,2,6,8].filter(i => v[coll.sides.indexOf(i)] === 4).join();
      assert.deepEqual(pairs.map(p => p.indices.map(i => coll.sides[i])),expected[oriented]);
    }
    {
      const oriented = v.flatMap((x,i) => x === 4 ? [i] : []).join();
      const [{indices:[a,shared]}, {indices:[,b]}] = pairs;
      let code = rel(v[a],v[shared]) + rel(v[shared],v[b]);
      if (code === "AA") code += rel(v[a],v[b]);
      const key = [item.group,oriented,code].join();
      if (angleCodes.has(key)) assert.equal(angleCodes.get(key),item.name);
      angleCodes.set(key,item.name);
      continue;
    }
  }
  assert.equal(angleCodes.size,120);
  assert(masks.size > 8);
  const engine = require("../public/trainers/last-layer.js").createLastLayer(coll,bh,collPairs);
  const drillData = require("../public/trainers/zb-recognition.js")({co,bh});
  const orders = require("../public/trainers/deductions.js").cornerOrders;
  assert.equal(drillData.rounds.length,493*16);
  assert.equal(drillData.rounds.filter(([o])=>o.item.label==="Solved").length,21*16);
  for (const [o,c,b] of drillData.rounds) {
    const v = b.view.slice(1);
    const reading = engine.readZBLL(v);
    assert.equal(orders[c.item.label],reading.cp.join(""));
    assert.equal(b.item.label,reading.pattern);
    const [first,second,third] = [o,c,b].map(q=>stickerColours(drillData.trainer,q.view,"Yellow"));
    assert(first.every((p,i)=>!p || (p.name==="Yellow" && second[i]===p)));
    assert(second.every((p,i)=>!p || third[i]===p));
    if (["U","T"].includes(o.item.label)) {
      const visible = second.flatMap((p,i)=>p && p.name!=="Yellow" ? [i] : []);
      if (v[0]===4 && v[2]===4) assert.deepEqual(visible,[6,8,14]);
      if (v[2]===4 && v[5]===4) assert.deepEqual(visible,[0,6,11]);
    }
    const refs = new Set(o.item.label==="Solved" ? [1,3,4,6] : collPairs(v,o.item.label).flatMap(p=>p.indices));
    assert.deepEqual(c.view.slice(1),v.slice(0,8).map((x,i)=>x===4 || refs.has(i) ? x : null));
    const bhPaint = stickerColours(bh,reading.view,"Yellow");
    assert(bhPaint.every((p,i)=>!p || third[i]===p));
  }
  const zb = methods[1].trainers.find(t => t.id === "zbll");
  assert.equal(zb.groups.length,43);
  assert.equal(new Set(zb.cases.map(c => c.id)).size,493);
  const seenZB = new Map();
  for (const group of zb.groups) {
    const subset = subsetTrainer(zb,group);
    assert.equal(subset.cases.length,({H1:8,H4:8,Solved:4,Diag:5})[group] ?? 12);
    const corners = coll.cases.find(c => c.name === group);
    for (const item of subset.cases) {
      assert.equal(item.views.length,16);
      for (const [i,v] of item.views.entries()) {
        assert.equal(v[10],i%4);
        const refs = collPairs(v,item.family).flatMap(p => p.indices);
        const cv = v.slice(0,8).map((x,j) => x === 4 || refs.includes(j) ? x : null);
        if (corners) assert(corners.views.some(x => x.join() === cv.join()),item.name);
        const edge = engine.readZBLL(v).view;
        assert(labels.has(edge.slice(0,4).join()));
        const paints = stickerColours(zb,v,"Yellow");
        const cornerPaints = stickerColours(coll,cv,"Yellow");
        const edgePaints = stickerColours(bh,edge,"Yellow");
        for (let j=0;j<15;j++) {
          if (cornerPaints[j]) assert.equal(paints[j],cornerPaints[j]);
          if ([2,10,11,13,14].includes(j)) assert.equal(paints[j],edgePaints[j]);
        }
        const signature = paints.map(p=>p?.name).join();
        if (seenZB.has(signature)) assert.equal(seenZB.get(signature),item.name);
        seenZB.set(signature,item.name);
      }
    }
  }
  assert.equal(seenZB.size,7772);
  const practice = page("trainer.html?trainer=bh");
  const bhNames = ["Block","Zebra","Poles","X-ray","Lion","Rhino","Ladder","Rope","Lightning","Rain","Loop","Ring"];
  assert.deepEqual(practice.nodes.cases.children.map(button=>button.children[1]),bhNames);
  assert.equal(practice.nodes.presets.children[2].textContent,"Lion / Rhino");
  await practice.nodes.start.click();
  assert.deepEqual(practice.nodes.answers.children.map(button=>button.firstChild.textContent),bhNames);
  assert.equal(practice.nodes.answers.children.length,12);
  practice.document.keydown({key:"=",type:"keydown",timeStamp:947});
  assert.match(practice.nodes.score.textContent,/1 correct/);
  for (const [trainer, count] of [[eo,7],[co,26],[cp,20]]) {
    const unique = new Set();
    for (const item of trainer.cases) for (const view of item.views) {
      unique.add(view.join());
      if (trainer !== eo) continue;
      const missing = [1,5,7,3].filter(index => !view.includes(index));
      const opposite = missing[0] + missing[1] === 8;
      assert.equal(item.name, missing.length === 4 ? "4 flip" : opposite ? "opp flip" : "adj flip");
      assert.equal(view.includes(10), missing.includes(1));
      assert.equal(view.includes(13), missing.includes(5));
    }
    assert.equal(unique.size, count);
  }
  assert(pll.cases.find(c => c.name === "Ua").views.some(v => v.join() === "0,0,1,2,Solved"));

  // A single top colour and a one-view case must never leave an empty view pool.
  const { nodes } = page("trainer.html?trainer=eo");
  nodes.colours.children[1].click();
  await nodes.start.click();
  let previous;
  for (let i = 0; i < 100; i++) {
    const visible = index => nodes["path" + (3513 + index)].style.fill === "#f3f5fa";
    assert(visible(4));
    const pattern = [1,5,7,3].map(visible).map(Number).join("");
    assert.notEqual(pattern, previous);
    previous = pattern;
    const answer = pattern === "0000" ? 0 : ["1010","0101"].includes(pattern) ? 2 : 1;
    nodes.answers.children[answer].click();
    assert.equal(nodes.score.textContent, (i + 1) + " / " + (i + 1) + " correct");
  }
  console.log("Navigation, all seven active trainers and 100 EO rounds passed.");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
