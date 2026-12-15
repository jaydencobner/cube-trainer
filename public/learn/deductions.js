"use strict";

function deductionStudy(parent) {
  const {bh,pll,cp,coll} = zbTrainers;
  const table = deductionTable(bh,pll);
  const panel = document.createElement("section");
  panel.className = "deduce";
  parent.append(panel);
  panel.innerHTML = `<label>Starting angle<select class="zb-picker">
    <option>0°</option><option>90°</option><option>180°</option><option>270°</option></select></label>
    <div class="zb-modes"><button class="secondary standard">Original checks</button><button class="secondary quick">Quick checks</button></div>
    <h3>1 · Find the corner order</h3>
    <p class="traditional">Keep the cube at this angle. Compare each pink pair in order. If both are adjacent, use the third pair to break the tie.</p>
    <p class="quick-note"></p>
    <div class="looks"></div>
    <details class="pivot-help"><summary>How to choose the shared sticker</summary>
    <p>On each corner, start at the top-colour sticker and count around the piece in the same direction. At the near corner follow top → front → right → top. Use three different pieces. Pick two stickers one step from their top colours and one two steps away, or the reverse. The odd one out stays pink in both looks.</p>
    <p>At the right corner follow top → right → back. At the far corner follow top → back → left. At the left corner follow top → left → front. Use the highlighted examples to learn the positions by shape.</p></details>
    <p class="cp-result"></p>
    <details><summary>Six possible corner orders at this angle</summary>
    <p>Read C for matching, A for adjacent and O for opposite. The last column shows the headlights you would see if you untwisted the corners in place.</p>
    <div class="cp-table"></div></details>
    <h3>2 · Read the near BH</h3>
    <p class="traditional">Read front then right. Use the sticker on top for a flipped edge. If both comparisons are adjacent, cross the two corner references.</p>
    <p class="edge-note"></p><div class="looks edge-looks"></div>
    <div class="near"></div>
    <details class="bh-help"><summary>Turn the quick reading into a BH name</summary>
    <p>If the first result is C or O, put s between the two letters. After AA, keep the first A and the last result with s between them. After AC or AO, read the third result, x, then the second result. Two matches across give AsA.</p>
    <p>For example, AOC becomes CxO. AAC becomes AsC.</p></details>
    <h3>3 · Predict the opposite BH</h3>
    <p>Which pattern will you see after a half turn? Use the pattern code regardless of twists and flips.</p>
    <div class="guesses"></div><p class="verdict" role="status"></p>
    <button class="secondary reveal">Show deduction</button>
    <div class="proof" hidden>
    <p class="order"></p>
    <div class="zb-angles"></div>
    <details><summary>Mirror and inverse family</summary>
    <p>The mirror swaps the visible faces and reverses the BH letters. The inverse reverses the permutation and undoes twists and flips at the returned pieces. Links open the case at its standard angle. Select a related case to study it. A repeated name means another angle of the same case.</p>
    <div class="zb-angles relatives"></div></details>
    <details><summary>How to work out the hidden edges</summary>
    <p>Number the near corner’s front and right reference colours 0 and 1. Their opposites are 2 and 3. Follow those references when the corner twists.</p>
    <p>Start with the two unused numbers in ascending order for back and left. Reverse them once for each true condition below. Two reversals cancel.</p>
    <ul><li>The front number is greater than the right.</li><li>The two edge colours are opposite.</li><li>The corner order is HoF, HoR or diagonal.</li></ul>
    <p class="calculation"></p>
    <p>At the next angle, use the next corner’s number as zero. Subtract it from both edge numbers, adding four if needed. Look up the new pair below.</p>
    </details>
    <details><summary>All 12 BH patterns for this corner order</summary><p>Each row keeps the same corners. The PLL column names the permutation with all the twists and flips removed.</p><div class="cycles"></div></details>
    </div>`;
  const find = s => panel.querySelector(s);
  const start = find("select");
  const proof = find(".proof");
  const reveal = find(".reveal");
  const verdict = find(".verdict");
  const cpLabel = name => name==="Solved" ? "Solved" : caseLabel(cp,name);
  const selection = (root,head,rows,chosen) => {
    root.replaceChildren();
    const grid = document.createElement("table");
    for (const row of [head,...rows]) {
      const tr = grid.insertRow();
      if (row===chosen) tr.className = "current";
      for (const text of row) {
        const cell = document.createElement(row===head ? "th" : "td");
        cell.textContent = text;
        tr.append(cell);
      }
    }
    root.append(grid);
  };
  let item,quick=false;
  find(".quick").onclick = () => { quick=true; draw(); };
  find(".standard").onclick = () => { quick=false; draw(); };
  function draw() {
    const angle = start.selectedIndex;
    const view = item.views[angle];
    const read = read1LLL(lastLayer,view);
    find(".quick").setAttribute("aria-pressed",quick);
    find(".standard").setAttribute("aria-pressed",!quick);
    panel.querySelectorAll(".traditional").forEach(p=>p.hidden=quick);
    find(".pivot-help").hidden = find(".bh-help").hidden = !quick;
    const evaluate = v => quick ? pivotChecks(v,read.co,collPairs(v,item.family)) :
      cornerChecks(v,item.family,collPairs);
    const {checks,code,sign} = evaluate(view);
    find(".quick-note").textContent = quick ?
      "Hold the shared pink sticker in mind. Compare it with each of the other two. The answers must differ. A means a diagonal piece. C means the piece one place " +
      (sign===1 ? "clockwise" : "anticlockwise") + " from the shared piece in solved order. O means the other neighbour." : "";
    const options = [];
    let selected,order;
    for (const [label,{cp:pieces}] of table) {
      const v = lastLayer.show({...read,cp:pieces}).v;
      const key = evaluate(v).code;
      const row = [key,pieces.join(""),cpLabel(label)];
      if (key===code) { selected = row; order = label; }
      options.push(row);
    }
    selection(find(".cp-table"),["Read","Order","CP"],options,selected);
    const looks = find(".looks");
    looks.replaceChildren();
    const paint = stickerColours(zbTrainers["1lll"],view,"Yellow");
    checks.forEach((indices,i) => comparisonDiagram(looks,
      (i===2 ? "Tie-break" : "Look "+(i+1)) + " · " + relation(...indices.map(j=>view[j])),
      indices.map(j=>coll.sides[j]),paint));
    find(".cp-result").textContent = code+" → "+cpLabel(order)+" · "+selected[1]+" in this view";
    const {rows} = table.get(order);
    const predicted = rows.find(r=>r.sequence[0]===read.pattern);
    const {sequence,ep,reasons} = predicted;
    const near = find(".near");
    near.replaceChildren();
    const diagram = document.createElement("div");
    const note = document.createElement("p");
    near.append(diagram,note);
    createCube(bh,diagram)(read.view,{name:"Yellow"});
    const edge = shortBH(read.view);
    const diagrams = find(".edge-looks");
    diagrams.replaceChildren();
    find(".edge-note").textContent = quick ?
      "Compare front with its reference. For C or O, read the right pair normally. For A, keep the front reference and compare the right edge to it. Finish on the right reference with the edge that gave A most recently." : "";
    if (quick) {
      const {sides} = bhPositions(read.view);
      edge.checks.forEach((pair,i)=>comparisonDiagram(diagrams,"Look "+(i+1)+" · "+relation(...pair.map(j=>read.view[j])),
        pair.map(j=>sides[j]),stickerColours(bh,read.view,"Yellow")));
    }
    note.textContent = quick ? edge.code+" → "+caseLabel(bh,edge.pattern,read.view) :
      caseLabel(bh,read.pattern,read.view)+" · "+readBH(read.view)[1];
    proof.hidden = true;
    reveal.hidden = false;
    verdict.textContent = "";
    const guesses = find(".guesses");
    guesses.replaceChildren();
    function show() {
      proof.hidden = false;
      reveal.hidden = true;
      for (const b of guesses.children) {
        b.disabled = true;
        if (b.textContent===sequence[2]) b.classList.add("current");
      }
    }
    reveal.onclick = show;
    for (const c of bh.cases) {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = c.name;
      button.onclick = () => {
        verdict.textContent = (c.name===sequence[2] ? "Correct. " : "You chose "+c.name+". ")+"The opposite pattern is "+sequence[2]+".";
        show();
      };
      guesses.append(button);
    }
    find(".order").textContent = "Underlying PLL · "+caseLabel(pll,predicted.pll)+" · "+sequence.join(" → ");
    find(".calculation").textContent = "Front and right give "+ep.slice(0,2).join(", ")+". "+
      (reasons.length ? "Reverse for "+reasons.join(" and ")+". " : "No reversals. ")+
      "Back and left give "+ep.slice(2).join(", ")+".";
    const cards = find(".zb-angles");
    cards.replaceChildren();
    sequence.forEach((pattern,i)=>{
      const card = document.createElement("article");
      const index = (angle+i)%4;
      const r = read1LLL(lastLayer,item.views[index]);
      card.innerHTML = "<strong></strong><div></div><b></b>";
      card.querySelector("strong").textContent = ["Start","Next","Opposite","Previous"][i]+" · "+index*90+"°";
      createCube(bh,card.querySelector("div"))(r.view,{name:"Yellow"});
      card.querySelector("b").textContent = caseLabel(bh,pattern,r.view);
      cards.append(card);
    });
    const relatives = find(".relatives");
    relatives.replaceChildren();
    const inverse = inverseLayer(read);
    const all = zbTrainers["1lll"];
    [read,mirrorLayer(read),inverse,mirrorLayer(inverse)].forEach((state,i)=>{
      const input = lastLayer.show(state);
      const key = lastLayer.identify(state).full;
      const target = all.cases.find(c=>c.id==="ll-"+key.replaceAll("/","-"));
      const preview = [...input.v,...state.eo,...state.ep.slice(0,2)];
      const card = document.createElement("article");
      card.innerHTML = "<strong></strong><div></div><a></a><small></small>";
      card.querySelector("strong").textContent = ["Current","Mirror","Inverse","Mirror inverse"][i];
      createCube(all,card.querySelector("div"))(preview,{name:"Yellow"});
      const link = card.querySelector("a");
      link.href = "trainer.html?trainer=1lll&group="+encodeURIComponent(target.group)+"&case="+target.id+"#learn";
      link.textContent = caseLabel(all,target.name);
      const r = lastLayer.read(input);
      card.querySelector("small").textContent = "BH · "+caseLabel(bh,r.pattern,r.view);
      relatives.append(card);
    });
    const lines = rows.map(r=>[r.ep.slice(0,2).join(""),...r.sequence,r.pll]);
    selection(find(".cycles"),["Pair","Start","+90°","+180°","+270°","PLL"],lines,lines[rows.indexOf(predicted)]);
  }
  start.onchange = draw;
  return (next,visible) => {
    panel.hidden = !visible;
    if (visible) { item=next; draw(); }
  };
}
