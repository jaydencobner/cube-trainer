"use strict";

function createPair(trainer, container) {
  const squares = [0,1].map(() => document.createElement("span"));
  container.replaceChildren(...squares);
  container.className = "colour-pair";
  container.setAttribute("role", "img");
  return (view, colour) => {
    const paints = stickerColours(trainer, view, colour.name);
    squares.forEach((square,i) => square.style.backgroundColor = paints[i]?.fill ?? "#565e71");
    container.setAttribute("aria-label", paints.map(p => p?.name ?? "Grey").join(" and "));
  };
}
