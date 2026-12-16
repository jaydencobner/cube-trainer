"use strict";

const get = id => document.getElementById(id);
const date = new Intl.DateTimeFormat(undefined, {dateStyle:"short", timeStyle:"medium"});

async function loadHistory() {
  get("results").hidden = get("login").hidden = true;
  get("attempts").replaceChildren();
  try {
    const response = await fetch("/api/v1/account/history");
    if (response.status === 401) {
      get("login").hidden = false;
      get("status").textContent = "Choose a profile to view your saved attempts.";
      return;
    }
    if (!response.ok) throw Error();
    const { attempts, nicknames } = await response.json();
    get("status").textContent = attempts.length
      ? "Latest " + attempts.length + " attempts · Local time · Newest first"
      : "No saved attempts yet. Start a drill while signed in.";
    for (const a of attempts) {
      const row = get("attempts").insertRow();
      const answered = a.outcome === "answered";
      const result = answered ? (a.correct ? "Correct" : "Incorrect") : "Abandoned";
      const time = answered ? (Number(a.elapsed_us) / 1e6).toFixed(3) + " s" : "—";
      const axis = fundamentals.trainers.find(t => t.id === a.trainer_id)?.axes?.find(pair => pair.includes(a.top_colour));
      const label = (id,name,zbId) => {
        const nickname = nicknames?.[a.trainer_id === "bhd" ? "bh" : a.trainer_id]?.[id] ?? nicknames?.zbll?.[zbId];
        return nickname ? name + " · " + nickname : name;
      };
      const drill = a.deduction
        ? "BHD · " + a.deduction[6] + " · " + a.deduction[8] + " · " + a.deduction[7]*90 + "°" +
          (a.assisted === "true" ? " · assisted" : "")
        : a.trainer_id.toUpperCase();
      const values = [date.format(new Date(a.presented_at)), drill,
        label(a.case_id,a.expected,a.expected_zb), axis?.join(" / ") ?? a.top_colour, label(a.submitted_case_id,a.answer,a.answer_zb) || "—", time, a.input_method || "—",
        result + (a.interrupted ? " · Interrupted" : "")];
      for (const value of values) row.insertCell().textContent = value;
      row.lastElementChild.className = result.toLowerCase();
    }
    get("results").hidden = !attempts.length;
  } catch {
    get("status").textContent = "Couldn’t load history. Check the Node server and reload.";
  }
}

window.addEventListener("pageshow", loadHistory);
