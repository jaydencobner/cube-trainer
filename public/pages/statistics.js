"use strict";

const get = id => document.getElementById(id);
const trainers = methods.flatMap(m => m.trainers);
const chart = progressChart(get("chart"), get("readout"));
const palette = cubePalette.colours;
let rows = [], request;
for (const t of trainers) get("trainer").add(new Option(t.id.toUpperCase(), t.id));
get("trainer").value = "4lll";


function render() {
  const options = {};
  for (const id of ["caseId","colour","input","metric","group"]) options[id] = get(id).value;
  options.size = Number(get("size").value);
  const days = Number(get("days").value);
  options.since = days ? Date.now() - days * 86400000 : 0;
  const report = analyse(rows, options);
  get("count").textContent = report.answered;
  get("accuracy").textContent = report.answered ? (100*report.correct/report.answered).toFixed(1)+"%" : "—";
  get("medianTime").textContent = report.median === null ? "—" : report.median.toFixed(3)+" s";
  get("legend").replaceChildren();
  report.lines.forEach((line,i) => {
    line.color = palette.find(c => c.name === line.key)?.fill ?? ["#d5fa79","#63caff","#fa917a","#cc98ff","#ffda45","#56d78c","#f3f5fa"][i%7];
    const item = document.createElement("span");
    item.style.borderColor = line.color;
    item.textContent = line.key + " · " + line.correct + "/" + line.answered + " correct";
    get("legend").append(item);
  });
  chart(report.lines, options.metric === "accuracy");
  if (!report.answered) get("readout").textContent = "No uninterrupted answers match these filters.";
}

async function load() {
  request?.abort();
  const controller = request = new AbortController();
  const trainer = trainers.find(t => t.id === get("trainer").value);
  const options = trainer.axes?.map(axis => axis.join(" / ")) ?? palette.map(c => c.name);
  const title = trainer.axes ? "Axis" : "Top colour";
  get("colour").parentElement.firstChild.textContent = title;
  get("group").options[0].textContent = title;
  get("colour").replaceChildren(new Option(trainer.axes ? "All axes" : "All colours", ""));
  for (const label of options) get("colour").add(new Option(label, label));
  get("caseId").replaceChildren(new Option("All cases",""));

  get("input").replaceChildren(new Option("All inputs",""));
  get("report").hidden = get("login").hidden = true;
  rows = [];
  get("status").textContent = "Loading results…";
  try {
    const response = await fetch("/api/v1/account/statistics?trainer=" + trainer.id, { signal: controller.signal });
    if (response.status === 401) {
      get("login").hidden = false;
      get("status").textContent = "Choose a profile to see your progress.";
      return;
    }
    if (!response.ok) throw Error();
    const data = await response.json();
    if (controller.signal.aborted) return;
    caseNicknames = data.nicknames ?? {};
    for (const c of trainer.cases) get("caseId").add(new Option(caseLabel(trainer,c.name),c.id));
    rows = data.rows;
    for (const row of rows) row.label = caseLabel(trainer,row.label);
    if (trainer.axes) {
      for (const row of rows) {
        const axis = trainer.axes.find(pair => pair.includes(row.colour));
        if (axis) row.colour = axis.join(" / ");
      }
    }
    for (const input of new Set(rows.map(r => r.input).filter(Boolean))) get("input").add(new Option(input,input));
    get("status").textContent = rows.length ? "" : "No saved answers for this trainer yet.";
    get("report").hidden = !rows.length;
    render();
  } catch {
    if (!controller.signal.aborted) get("status").textContent = "Unable to load results. Check the server and reload.";
  }
}
get("filters").onchange = e => e.target.id === "trainer" ? load() : render();
get("controls").onchange = render;
window.addEventListener("pageshow", load);
