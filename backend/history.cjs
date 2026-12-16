"use strict";

const { methods } = require("../public/trainers/catalogue.js");
const zbIds = new Map(methods.flatMap(m => m.trainers).find(t => t.id === "1lll")
  .cases.filter(c => c.zbId).map(c => [c.id,c.zbId]));

module.exports = async function history(pool, owner) {
  const { rows } = await pool.query(`
    SELECT a.presented_at, a.elapsed_us, a.outcome, a.interrupted, a.input_method,
           CASE WHEN r.trainer_id='bhd' THEN cv.pattern END AS deduction,
           s.settings->>'assisted' AS assisted,
           r.trainer_id, r.case_id, r.submitted_case_id, r.top_colour, target.label AS expected, submitted.label AS answer,
           r.submitted_case_id = r.case_id AS correct,
           (SELECT count(*)::int FROM attempt_event e WHERE e.attempt_id=a.id) AS event_count
    FROM practice_session s
    JOIN attempt a ON a.session_id=s.id
    JOIN recognition r ON r.attempt_id=a.id
    LEFT JOIN case_view cv ON r.trainer_id='bhd' AND cv.trainer_id=r.trainer_id AND cv.revision=r.revision
      AND cv.case_id=r.case_id AND cv.view_key=r.view_key
    JOIN case_definition target ON target.trainer_id=r.trainer_id AND target.case_id=r.case_id
    LEFT JOIN case_definition submitted ON submitted.trainer_id=r.trainer_id
      AND submitted.case_id=r.submitted_case_id
    WHERE s.account_id=$1
    ORDER BY a.presented_at DESC, a.id DESC LIMIT 100`, [owner]);
  for (const row of rows) if (row.trainer_id === "1lll") {
    row.expected_zb = zbIds.get(row.case_id);
    row.answer_zb = zbIds.get(row.submitted_case_id);
  }
  return rows;
};
