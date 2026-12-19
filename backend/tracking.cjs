"use strict";

const { createHash } = require("node:crypto");
const { methods, cubePalette, stickerColours } = require("../public/trainers/catalogue.js");
const sha = value => createHash("sha256").update(JSON.stringify(value)).digest();
const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const instant = value => Number.isSafeInteger(value) && value > 0 && value < 8640000000000000;
const subset = (list, allowed, min) => Array.isArray(list) && list.length >= min &&
  new Set(list).size === list.length && list.every(x => allowed.includes(x));

function answerIds(trainer,s,view) {
  if (!trainer.stages) return s.cases;
  return trainer.cases.filter(item => item.stage === view[0] && (trainer.id !== "zb" || s.cases.includes(item.id))).map(item => item.id);
}

function validate(s, a) {
  const trainer = methods.flatMap(m => m.trainers).find(t => t.id === s.trainer);
  if (!trainer || s.revision !== trainer.revision || !uuid(s.id) || !instant(s.start) ||
      !subset(s.cases, trainer.cases.map(c => c.id), 2) ||
      !subset(s.colours, cubePalette.colours.map(c => c.name), 1) ||
      !["touch","desktop"].includes(s.device) || typeof s.zone !== "string" || s.zone.length > 80)
    return false;
  if (trainer.id === "zb") {
    const selected = trainer.cases.filter(c=>s.cases.includes(c.id));
    const orientations = selected.filter(c=>c.stage==="ocll");
    if (!orientations.length || !selected.some(c=>c.stage==="cp") ||
        selected.filter(c=>c.stage==="bh").length<2) return false;
    const angles = s.practice?.angles;
    if (angles !== undefined) {
      const groups = orientations.map(c=>c.views.map((_,i)=>c.id+"-"+i));
      if (!subset(angles,groups.flat(),1) || groups.some(g=>!g.some(id=>angles.includes(id)))) return false;
    }
  }
  if (!a) return true;
  if (a.events !== undefined && (!Array.isArray(a.events) || a.events.length > 32 ||
      a.events.some((e, i) => !e || !["blur","focus","hidden","visible"].includes(e.kind) ||
        !Number.isSafeInteger(e.us) || e.us < (i ? a.events[i-1].us : 0) || e.us > a.us ||
        (!a.interrupted && ["blur","hidden"].includes(e.kind))))) return false;
  const item = trainer.cases.find(c => c.id === a.caseId);
  const view = item?.views.find(v => JSON.stringify(v) === JSON.stringify(a.view));
  return view && s.cases.includes(a.caseId) && s.colours.includes(a.colour) &&
    uuid(a.id) && instant(a.presented) && Number.isSafeInteger(a.us) && a.us >= 0 &&
    instant(a.presented + Math.round(a.us / 1000)) &&
    Number.isInteger(a.ordinal) && a.ordinal > 0 && a.ordinal <= 2147483647 &&
    typeof a.interrupted === "boolean" &&
    (a.answer === null ? a.input === null :
      s.cases.includes(a.answer) && answerIds(trainer,s,view).includes(a.answer) && ["mouse","keyboard","touch","pen","button"].includes(a.input));
}

async function saveTracking(user, data, transact, json) {
  const { session: s, attempt: a, end } = data;
  const fail = (status, error) => json(status, { error });
  if (!user || s?.owner !== user.id) return fail(401, "Sign in again.");
  if (!validate(s, a) || (!a && !end) || (end !== undefined && (!instant(end) || end < s.start)))
    return fail(400, "Invalid training record.");
  const definition = methods.flatMap(m => m.trainers).find(t => t.id === s.trainer);
  const settings = { cases: s.cases, colours: s.colours, format: definition.format ?? "last-layer-15-v1" };
  if (s.trainer === "zb" && s.practice?.angles) settings.angles = s.practice.angles;
  if (s.trainer === "bhd") {
    settings.assisted = s.practice?.assisted === true;
    settings.labels = ["names","codes"].includes(s.practice?.labels) ? s.practice.labels : "both";
  }
  try {
    const saved = await transact(async db => {
      const session = await db.query(`INSERT INTO practice_session AS p
        (id,account_id,trainer_id,revision,started_at,status,timezone,device_class,app_version,timing_version,settings)
        VALUES ($1,$2,$3,$4,$5,'active',$6,$7,'tracking-1',1,$8)
        ON CONFLICT (id) DO UPDATE SET status=p.status
        WHERE p.account_id=excluded.account_id AND p.trainer_id=excluded.trainer_id
          AND p.revision=excluded.revision AND p.settings=excluded.settings
          AND p.started_at=excluded.started_at AND p.device_class=excluded.device_class
          AND p.timezone=excluded.timezone RETURNING id`,
        [s.id,user.id,s.trainer,s.revision,new Date(s.start),s.zone,s.device,settings]);
      if (!session.rowCount) return false;
      if (a) {
        const hash = sha([s.id, a]);
        const insert = await db.query(`INSERT INTO attempt
          (id,session_id,ordinal,presented_at,finished_at,elapsed_us,outcome,interrupted,input_method,input_action,payload_hash)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING`,
          [a.id,s.id,a.ordinal,new Date(a.presented),new Date(a.presented + Math.round(a.us/1000)),
            a.us,a.answer ? "answered" : "abandoned",a.interrupted,a.input,
            a.input === "keyboard" ? "1234567890-="[s.cases.indexOf(a.answer)] : null,hash]);
        if (!insert.rowCount) {
          const match = await db.query("SELECT 1 FROM attempt WHERE id=$1 AND session_id=$2 AND payload_hash=$3",
            [a.id,s.id,hash]);
          if (!match.rowCount) throw new Error("conflict");
        } else {
          const trainer = methods.flatMap(m => m.trainers).find(t => t.id === s.trainer);
          const stickers = stickerColours(trainer,a.view,a.colour).map(c => c?.name ?? null);
          await db.query(`INSERT INTO recognition
            (attempt_id,trainer_id,revision,case_id,view_key,top_colour,answer_ids,submitted_case_id,stimulus)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [a.id,s.trainer,s.revision,a.caseId,sha(a.view).toString("hex"),a.colour,answerIds(trainer,s,a.view),a.answer,
              { format: settings.format, stickers }]);
          for (const [index, event] of (a.events || []).entries()) {
            await db.query(`INSERT INTO attempt_event (attempt_id,event_no,offset_us,kind)
              VALUES ($1,$2,$3,$4)`, [a.id,index+1,event.us,event.kind]);
          }
        }
      }
      if (end) await db.query(`UPDATE practice_session SET status='completed', ended_at=$2
        WHERE id=$1 AND status='active'`, [s.id,new Date(end)]);
      return true;
    });
    if (saved) return json(200, { saved: true });
  } catch (error) {
    if (error.message !== "conflict") throw error;
  }
  return fail(409, "Conflicting training record.");
}

module.exports = { saveTracking };
