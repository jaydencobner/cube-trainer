"use strict";

module.exports = async function history(pool, owner) {
  const { rows } = await pool.query(`
    SELECT a.presented_at, a.elapsed_us, a.outcome, a.interrupted, a.input_method,
           r.trainer_id, r.case_id, r.submitted_case_id, r.top_colour, target.label AS expected, submitted.label AS answer,
           r.submitted_case_id = r.case_id AS correct,
           (SELECT count(*)::int FROM attempt_event e WHERE e.attempt_id=a.id) AS event_count
    FROM practice_session s
    JOIN attempt a ON a.session_id=s.id
    JOIN recognition r ON r.attempt_id=a.id
    JOIN case_definition target ON target.trainer_id=r.trainer_id AND target.case_id=r.case_id
    LEFT JOIN case_definition submitted ON submitted.trainer_id=r.trainer_id
      AND submitted.case_id=r.submitted_case_id
    WHERE s.account_id=$1
    ORDER BY a.presented_at DESC, a.id DESC LIMIT 100`, [owner]);
  return rows;
};
