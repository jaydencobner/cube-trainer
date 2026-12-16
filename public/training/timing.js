"use strict";

// Plain HTTP on a LAN lacks randomUUID but still provides getRandomValues.
function timingId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
}

function createTiming(trainer) {
  const status = byId("save-status");
  const display = byId("times");
  let session, round, sum, count, ordinal;
  let pending = 0, failed = false;
  const date = tick => Math.round(performance.timeOrigin + tick);
  const seconds = us => (us / 1e6).toFixed(3) + " s";
  const guest = "Guest · times shown for this session only";
  const online = location.protocol === "http:" || location.protocol === "https:";

  function showStatus(text) {
    status.textContent = failed ? "Some times could not be saved. Check your connection and sign-in." :
      pending ? "Saving…" : text;
  }

  async function save(record, attempt, end) {
    if (!record.owner) return;
    pending++;
    showStatus();
    const body = JSON.stringify({ session: record, attempt, end });
    let saved = false;
    for (let i = 0; i < 3; i++) {
      try {
        const response = await fetch("/api/v1/account/tracking", {
          method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true,
        });
        if (response.ok) { saved = true; break; }
        if (response.status < 500) break;
      } catch { /* Retry the identical attempt ID after connection errors. */ }
      if (i < 2) await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
    pending--;
    if (!saved) failed = true;
    showStatus("Saved");
  }

  function record(kind) {
    if (!round) return;
    if (kind === "blur" || kind === "hidden") round.interrupted = true;
    if (round.start == null || round.events.length >= 32) return;
    round.events.push({ kind, us: Math.round((performance.now() - round.start) * 1000) });
  }
  window.addEventListener("blur", () => record("blur"));
  window.addEventListener("focus", () => record("focus"));
  document.addEventListener("visibilitychange", () => record(document.hidden ? "hidden" : "visible"));

  function finish(answer, input, tick) {
    const { start, ...attempt } = round;
    round = null;
    const us = Math.round((tick - start) * 1000);
    if (answer) {
      if (answer === attempt.caseId && !attempt.interrupted) {
        count++;
        sum += us;
      }
      display.textContent = "Last " + seconds(us) + (attempt.interrupted ? " (interrupted)" : "") +
        " · Correct avg " + (count ? seconds(sum / count) : "—");
    }
    attempt.events = attempt.events.filter(event => event.us <= us);
    return { ...attempt, answer, input, us };
  }

  function close() {
    if (!session) return;
    const tick = performance.now();
    const abandoned = round?.start != null ? finish(null, null, tick) : undefined;
    save(session, abandoned, date(tick));
    session = round = null;
  }

  return {
    start(cases, colours, owner, practice) {
      session = {
        id: timingId(), owner, start: date(performance.now()), cases, colours,
        trainer: trainer.id, revision: trainer.revision, practice,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        device: navigator.maxTouchPoints ? "touch" : "desktop",
      };
      sum = count = ordinal = 0;
      display.textContent = "Last — · Correct avg —";
      showStatus(owner ? "Saving to your account" : guest);
    },
    present(item, view, colour) {
      const current = round = { caseId: item.id, view, colour, events: [], interrupted: false };
      requestAnimationFrame(() => {
        if (round !== current) return;
        current.start = performance.now();
        current.presented = date(current.start);
        current.id = timingId();
        current.ordinal = ++ordinal;
        current.interrupted ||= document.hidden || !document.hasFocus();
      });
    },
    answer(id, event) {
      const tick = event?.timeStamp ?? performance.now();
      if (round?.start == null || tick < round.start) return false;
      const input = event?.type === "keydown" ? "keyboard" : event?.pointerType || "button";
      const attempt = finish(id, input, tick);
      save(session, attempt);
      return true;
    },
    close,
    async owner() {
      if (!online) return null;
      try {
        const res = await fetch("/api/v1/account/me", { signal: AbortSignal.timeout(3000) });
        if (res.ok) return (await res.json()).user?.id ?? null;
      } catch { /* The standalone trainer can still run. */ }
      return null;
    },
  };
}
