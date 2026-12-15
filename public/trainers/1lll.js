"use strict";

// Store the eight visible corner slots, four flip bits, then the F/R edge
// colours. Neither the viewing angle nor the two hidden colours are inputs.
function read1LLL(engine,view) {
  const top = view.slice(8,12).map((flip,i) => flip ? (view[12+i] ?? null) : 4);
  return engine.read({v:view.slice(0,8),top,side:[0,1].map(i => view[8+i] ? 4 : view[12+i])});
}

function build1LLL(engine,ollcp,zbll,bh) {
  const skip = {name:"OLLCP skip",group:"OLL skip",family:"Oriented",
    views:[[4,0,4,0,1,4,1,4,0,0,0,0]]};
  const parents = [...ollcp.cases,skip];
  let catalogue;
  function viewsFor(state) {
    const views = new Map();
    const bases = [];
    for (let turn=0;turn<4;turn++) {
      const rotate = a => a.slice(turn).concat(a.slice(0,turn));
      const {v} = engine.show({co:rotate(state.co),cp:rotate(state.cp),
        eo:rotate(state.eo),ep:rotate(state.ep)});
      bases.push([...v,...rotate(state.eo),...rotate(state.ep).slice(0,2)]);
    }
    for (let shift=0;shift<4;shift++) {
      for (const base of bases) {
        const view = base.map((x,i) => x == null || x===4 || (i>=8 && i<12) ? x : (x+shift)%4);
        views.set(view.join(),view);
      }
    }
    return [...views.values()];
  }
  function generate() {
    const known = new Map(zbll.cases.map(c => [engine.readZBLL(c.views[0]).ids.full,c]));
    const cases = [];
    for (const parent of parents) {
      const ref = parent.views[0];
      const first = engine.readOLLCP({v:ref.slice(0,8),top:ref.slice(8).map(f => f ? null : 4)});
      const seen = new Set();
      for (const pattern of bh.cases) {
        const state = engine.combine(first,pattern.name);
        const key = state.ids.full;
        if (seen.has(key) || (parent === skip && pattern.name === "CsC")) continue;
        seen.add(key);
        const zb = known.get(key);
        // Only materialise views for the requested subset in the browser.
        let views;
        cases.push({id:"ll-"+key.replaceAll("/","-"),name:zb?.name ?? parent.name+" · "+seen.size,
          group:parent.name,family:parent.family,oll:parent.group,zbId:zb?.id,
          get views() { return views ??= viewsFor(state); }});
      }
    }
    return cases;
  }
  return {id:"1lll",title:"One-look last layer",revision:1,
    summary:"Combine OLLCP and BH to recognise all 3,915 cases.",
    prompt:"Keep the OLLCP angle in mind. Read the front and right edges against the near corner.",
    groupLabel:"OLLCP subset",groups:parents.map(p => p.name),
    get cases() { return catalogue ??= generate(); },
    fixed:[4],sides:ollcp.sides,format:ollcp.format};
}
if (typeof module !== "undefined") module.exports = {build1LLL,read1LLL};
