"use strict";

function progressChart(canvas, readout) {
  const ctx = canvas.getContext("2d");
  let series = [], percent = false, targets = [];
  const format = y => percent ? y.toFixed(1) + "%" : y.toFixed(3) + " s";
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    targets = [];
    let start = Infinity, end = -Infinity, max = 0;
    for (const line of series) for (const p of line.points) {
      start = Math.min(start, p.x);
      end = Math.max(end, p.x);
      max = Math.max(max, p.y);
    }
    if (!Number.isFinite(start)) {
      readout.textContent = "Too few samples for this window. Try a smaller one.";
      return;
    }
    readout.textContent = "Hover or tap a point for its time and value.";
    const left = 58, right = w - 9, bottom = h - 35;
    const ceiling = percent ? 100 : Math.max(0.1, Math.ceil(max * 10) / 10);
    ctx.font = "12px system-ui";
    ctx.fillStyle = "#b1b7c6";
    ctx.textAlign = "right";
    for (let i=0; i<=4; i++) {
      const y = bottom - (bottom-14)*i/4;
      ctx.fillText((ceiling*i/4).toFixed(percent ? 0 : 2) + (percent ? "%" : "s"), left-7, y+4);
      ctx.fillRect(left,y,right-left,0.25);
    }
    const ticks = start === end ? 1 : w < 550 ? 2 : 5;
    for (let i=0; i<ticks; i++) {
      const fraction = ticks === 1 ? 0.5 : i/(ticks-1);
      const d = new Date(start + (end-start)*fraction);
      const label = end-start >= 86400000 ? d.toLocaleDateString() : d.toLocaleTimeString("en-GB");
      ctx.textAlign = fraction === 0 ? "left" : fraction === 1 ? "right" : "center";
      ctx.fillText(label,left+(right-left)*fraction,h-9);
    }
    for (const line of series) {
      ctx.strokeStyle = ctx.fillStyle = line.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const first = targets.length;
      for (const p of line.points) {
        const x = left + (right-left)*(start === end ? 0.5 : (p.x-start)/(end-start));
        const y = bottom-(bottom-14)*p.y/ceiling;
        ctx.lineTo(x,y);
        targets.push({ x,y,p,key:line.key });
      }
      ctx.stroke();
      if (line.points.length < 200) {
        for (let i=first; i<targets.length; i++) {
          ctx.beginPath();
          ctx.arc(targets[i].x,targets[i].y,3,0,2*Math.PI);
          ctx.fill();
        }
      }
    }
  }
  canvas.addEventListener("pointermove", inspect);
  canvas.addEventListener("pointerdown", inspect);
  function inspect(event) {
    let distance = Infinity;
    let nearest;
    for (const t of targets) {
      const d = (t.x-event.offsetX)**2 + (t.y-event.offsetY)**2;
      if (d < distance) { distance = d; nearest = t; }
    }
    if (nearest) readout.textContent = [nearest.key, new Date(nearest.p.x).toLocaleString(), format(nearest.p.y)].join(" · ");
  }
  new ResizeObserver(draw).observe(canvas);
  return (lines, accuracy) => {
    series = lines;
    percent = accuracy;
    draw();
  };
}
