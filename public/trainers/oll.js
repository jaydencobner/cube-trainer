"use strict";

// Reference angles and OLL numbers from https://speedcubedb.com/a/3x3/OLL.
// Each entry gives the four twists / four flips in last-layer engine order.
function ollCodes() {
  return `
    2121/1111 1221/1111 1110/1111 0222/1111 0111/0011 2022/1001 1110/1100 0222/1001
    2022/0110 1011/0110 1110/0011 2022/0011 1110/1010 0222/1010 0111/1010 2022/1010
    0201/1111 1002/1111 2001/1111 0000/1111 2121/0000 1221/0000 1002/0000 0012/0000
    0102/0000 2202/0000 1110/0000 0000/1100 2001/0110 2001/0011 0012/1001 0012/0011
    0012/1010 2001/1010 0102/0011 0102/0110 0102/1100 2010/1100 0201/0101 1020/0101
    1002/0011 1002/0110 2100/0110 0021/0011 0021/1010 2100/0101 2112/1001 1221/1100
    2112/0110 1221/0011 1221/1010 2112/0101 2121/0011 2121/1001 2121/0101 2121/1010
    0000/1010
  `.trim().split(/\s+/);
}

function buildOLL(fundamentals) {
  const codes = ollCodes();
  const eo = fundamentals.trainers.find(t => t.id === "eo");
  const co = fundamentals.trainers.find(t => t.id === "co");
  const match = (trainer,indices) => trainer.cases.find(c =>
    c.views.some(v => v.length === indices.length && v.every(i => indices.includes(i))))?.name;
  const cases = codes.map((code,index) => {
    const [twists,flips] = code.split("/");
    const views = [];
    let group, edges;
    for (let turn=0;turn<4;turn++) {
      const corners = [], sides = [];
      for (let i=0;i<4;i++) {
        const j = (i+turn)%4;
        const c = [[2,11,14],[8,12,null],[6,null,null],[0,null,9]][i][twists[j]];
        const e = [[1,10],[5,13],[7,null],[3,null]][i][flips[j]];
        if (c !== null) corners.push(c);
        if (e !== null) sides.push(e);
      }
      if (!turn) {
        group = twists === "0000" ? "Oriented" : match(co,corners);
        edges = flips === "0000" ? "Cross" : match(eo,sides);
        if (!group || !edges) throw Error("Unknown OLL pattern " + code);
      }
      const view = corners.concat(sides).sort((a,b) => a-b);
      if (!views.some(v => v.join() === view.join())) views.push(view);
    }
    return {id:"oll-"+(index+1),name:"OLL "+(index+1),group,edges,views};
  });
  return {id:"oll",title:"Orientation of the last layer",revision:1,
    summary:"Learn all 57 OLLs by combining corner and edge orientation.",
    prompt:"Find the corner pattern, then check which edges are flipped relative to it.",
    groups:[...co.cases.map(c=>c.name),"Oriented"],groupLabel:"Corner orientation",fixed:[4],cases};
}
if (typeof module !== "undefined") module.exports = {buildOLL,ollCodes};
