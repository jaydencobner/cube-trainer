"use strict";

// Keep the SVG inline at runtime so file:// drills can change individual stickers.
function createCube(trainer, preview) {
  const container = preview ?? byId("cube");
  container.innerHTML = `<svg
   width="130.60378"
   height="100.6998"
   viewBox="0 0 130.60378 100.6998"
   version="1.1"
   id="svg1" role="img" aria-labelledby="cube-title" aria-describedby="cube-description"
   xmlns="http://www.w3.org/2000/svg"
   xmlns:svg="http://www.w3.org/2000/svg">
  <title id="cube-title">Last-layer cube</title>
  <desc id="cube-description"></desc>
  <defs
     id="defs1" />
  <g
     id="layer1"
     transform="translate(840.96794,2491.8639)">
    <g
       id="g3527"
       transform="translate(-1035.4737,-1016.514)">
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 194.85571,-1437.5 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3513" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 216.50635,-1425 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3514" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 238.15698,-1412.5 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3515" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 216.50634,-1450 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3516" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 238.15698,-1437.5 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3517" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 259.80761,-1425 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3518" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 238.15698,-1462.5 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3519" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 259.80762,-1450 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3520" />
      <path
         style="fill:#ffff00;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 281.45825,-1437.5 c 0,0 21.65063,12.5 21.65063,12.5 l 21.65064,-12.5 -21.65064,-12.5 z"
         id="path3521" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 194.85571,-1437.5 c 0,0 21.65063,12.5 21.65063,12.5 v 25 l -21.65064,-12.5 z"
         id="path3522" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 216.50635,-1425 c 0,0 21.65063,12.5 21.65063,12.5 v 25 l -21.65064,-12.5 z"
         id="path3523" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 238.15698,-1412.5 c 0,0 21.65063,12.5 21.65063,12.5 v 25 l -21.65063,-12.5 z"
         id="path3524" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 324.75951,-1437.5 c 0,0 -21.65063,12.5 -21.65063,12.5 v 25 l 21.65064,-12.5 z"
         id="path3525" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 303.10887,-1425 c 0,0 -21.65063,12.5 -21.65063,12.5 v 25 l 21.65064,-12.5 z"
         id="path3526" />
      <path
         style="fill:#808080;stroke:#000000;stroke-width:0.7;stroke-linecap:round;stroke-linejoin:round"
         d="m 281.45824,-1412.5 c 0,0 -21.65063,12.5 -21.65063,12.5 v 25 l 21.65063,-12.5 z"
         id="path3527" />
    </g>
  </g>
</svg>`;
  const stickers = Array.from({ length: 15 }, (_, index) => {
    const id = "path" + (3513 + index);
    return preview ? container.querySelector("#" + id) : byId(id);
  });
  if (preview) {
    // Multiple independent previews can sit alongside the same form.
    for (const node of container.querySelectorAll("[id]")) node.removeAttribute("id");
    for (const attr of ["aria-labelledby","aria-describedby"]) container.firstElementChild.removeAttribute(attr);
  }
  const names = [
    "top front-left", "top front", "top front-right", "top left", "centre",
    "top right", "top back-left", "top back", "top back-right",
    "front left", "front edge", "front right", "right back", "right edge", "right front",
  ];

  function showCube(view, colour) {
    const paints = stickerColours(trainer, view, colour.name);
    const description = [];
    stickers.forEach((sticker, i) => {
      const paint = paints[i];
      sticker.style.fill = paint?.fill ?? "#565e71";
      if (paint) description.push(names[i] + " " + paint.name);
    });
    if (preview) {
      container.firstElementChild.setAttribute("aria-label", description.join(", "));
      return;
    }
    byId("active-colour").style.setProperty("--dot", colour.fill);
    byId("cube-description").textContent = description.join(", ");
  }

  return showCube;
}
