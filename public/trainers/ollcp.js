"use strict";

// Reference numbering https://speedcubedb.com/a/3x3/OLLCP1 through OLLCP57.
// Columns are the relative corner permutations listed below. Multiple digits
// in a column are equivalent under rotation. 27.2 follows by elimination.
function buildOLLCP(oll, coll, engine, codes) {
  const order = `
    5,46,13,13,46,2 5,4,1,3,6,2 5,4,2,3,6,1 5,6,3,1,4,2 5,1,6,4,3,2 5,3,4,6,1,2
    5,4,1,3,6,2 5,6,3,1,4,2 5,3,4,6,1,2 5,6,3,1,4,2 5,4,1,3,6,2 5,3,4,6,1,2
    5,4,1,3,6,2 5,6,3,1,4,2 5,1,6,4,3,2 5,3,4,6,1,2 5,3,4,6,1,2 5,6,3,1,4,2
    5,6,3,1,4,2 5,1346,1346,1346,1346,2 5,46,13,13,46,2 5,4,1,3,6,2 5,6,3,1,4,2 5,1,6,4,3,2
    5,1,6,4,3,2 5,4,1,3,6,2 5,4,1,3,6,2 5,4,1,3,6,2 5,6,3,1,4,2 5,6,3,1,4,2
    5,1,6,4,3,2 5,1,6,4,3,2 5,1,6,4,3,2 5,6,3,1,4,2 5,1,6,4,3,2 5,1,6,4,3,2
    5,1,6,4,3,2 5,6,3,1,4,2 5,3,4,6,1,2 5,4,1,3,6,2 5,6,3,1,4,2 5,6,3,1,4,2
    5,3,4,6,1,2 5,1,6,4,3,2 5,1,6,4,3,2 5,3,4,6,1,2 5,6,3,1,4,2 5,4,1,3,6,2
    5,6,3,1,4,2 5,4,1,3,6,2 5,4,1,3,6,2 5,6,3,1,4,2 5,6,3,1,4,2 5,6,3,1,4,2
    5,46,13,13,46,2 5,46,13,13,46,2 5,46,13,13,46,2
  `.trim().split(/\s+/);
  const permutations = ["0123","0132","0213","0231","0312","0321"];
  const groups = [...oll.cases.map(c => c.name),"OLL skip"];
  const cases = [];
  const rotate = (a,i) => a.slice(i).concat(a.slice(0,i));
  groups.forEach((group,index) => {
    const [co,eo] = (codes[index] ?? "0000/0000").split("/").map(s => Array.from(s,Number));
    const family = oll.cases[index]?.group ?? "Oriented";
    const seen = new Set();
    const labels = order[index]?.split(",") ?? ["","Adj","Adj","Adj","Adj","Diag"];
    permutations.forEach((permutation,j) => {
      const cp = Array.from(permutation,Number);
      const key = engine.identify({co,eo,cp}).ollcp;
      if (seen.has(key) || !labels[j]) return;
      seen.add(key);
      const views = [];
      for (let offset=0;offset<4;offset++) for (let turn=0;turn<4;turn++) {
        const v = engine.showOLLCP({co:rotate(co,turn),eo:rotate(eo,turn),
          cp:rotate(cp,turn).map(c => (c+offset)%4)});
        if (!views.some(other => other.join() === v.join())) views.push(v);
      }
      const skip = group === "OLL skip";
      const label = labels[j];
      const name = skip ? label : "OLLCP " + (index+1) + "." + [...label].join("/");
      const id = skip ? label.toLowerCase() : (index+1) + "-" + label[0];
      cases.push({id:"ollcp-"+id,name,group,family,views});
    });
  });
  cases.sort((a,b) => groups.indexOf(a.group)-groups.indexOf(b.group) || (a.name < b.name ? -1 : 1));
  return {id:"ollcp",title:"OLL with corner permutation",revision:2,
    summary:"Read the OLL shape, then compare the COLL reference stickers.",
    prompt:"Keep the OLL shape in view as you compare the corners.",
    groupLabel:"OLL subset",groups,cases,fixed:[4],sides:coll.sides,format:coll.format};
}
if (typeof module !== "undefined") module.exports = buildOLLCP;
