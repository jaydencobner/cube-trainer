"use strict";

const { methods } = require("../public/trainers/catalogue.js");
const trainers = methods.flatMap(m => m.trainers);

module.exports = async function saveNicknames(pool, user, data, json) {
  if (!user || user.id !== data.id) return json(409, { error:"Profile changed. Reload this page." });
  const trainer = trainers.find(t => t.id === data.trainer);
  const names = data.names;
  if (!trainer || !names || typeof names !== "object" || Array.isArray(names))
    return json(400, { error:"Choose a trainer and its cases." });
  const grouped = trainer.id === "zbll";
  if (grouped && !trainer.groups.includes(data.group)) return json(400,{error:"Choose a COLL subset."});
  const clean = {};
  for (const [id, value] of Object.entries(names)) {
    if (!trainer.cases.some(c => c.id === id && (!grouped || c.group === data.group)) || typeof value !== "string" ||
        value.length > 40 || /[\x00-\x1f]/.test(value))
      return json(400, { error:"Use a valid case and a nickname of up to 40 characters." });
    if (value.trim()) clean[id] = value.trim();
  }
  // Preserve other COLL subsets when editing a page of ZBLL names.
  const clear = trainer.cases.filter(c => !grouped || c.group === data.group).map(c => c.id);
  const {rows} = await pool.query(`UPDATE account SET preferences =
    jsonb_set(preferences, '{nicknames}', coalesce(preferences->'nicknames','{}'::jsonb)
      || jsonb_build_object($2::text, (coalesce(preferences->'nicknames'->($2::text),'{}'::jsonb)
        - $4::text[]) || $3::jsonb))
    WHERE id=$1 RETURNING preferences->'nicknames' AS nicknames`, [user.id,trainer.id,clean,clear]);
  if (!rows.length) return json(409, { error:"Profile no longer available." });
  return json(200, rows[0]);
};
