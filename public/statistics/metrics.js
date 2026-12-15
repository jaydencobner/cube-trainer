"use strict";

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b) => a-b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[i] : (sorted[i-1] + sorted[i]) / 2;
}

// Input is ordered by presentation time. Keep separate windows for every line.
function analyse(rows, { caseId, colour, input, group, metric, size, since }) {
  const groups = new Map();
  const times = [];
  let answered = 0;
  for (const row of rows) {
    if (row.interrupted || (caseId && row.id !== caseId) ||
        (colour && row.colour !== colour) || (input && row.input !== input)) continue;
    const key = row[group] || "All";
    if (!groups.has(key)) groups.set(key, { key, samples: [], points: [], answered: 0, correct: 0 });
    const line = groups.get(key);
    const x = Date.parse(row.at);
    if (x >= since) {
      answered++;
      line.answered++;
      if (row.correct) {
        times.push(row.seconds);
        line.correct++;
      }
    }
    if (!row.correct && metric !== "accuracy") continue;
    line.samples.push(metric === "accuracy" ? Number(row.correct) * 100 : row.seconds);
    if (line.samples.length > size) line.samples.shift();
    if (x < since || line.samples.length < size) continue;
    const y = metric === "median" ? median(line.samples) :
      line.samples.reduce((total, n) => total + n, 0) / size;
    line.points.push({ x, y });
  }
  return { answered, correct: times.length, median: median(times),
    lines: [...groups.values()].filter(line => line.answered) };
}
if (typeof module !== "undefined") module.exports = { analyse };
