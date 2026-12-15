"use strict";

// Return only the measurements used by the chart, scoped to the session owner.
module.exports = async function measurements(pool, owner, trainer) {
  const { rows } = await pool.query(`
    SELECT a.presented_at AS at, a.elapsed_us::float8 / 1000000 AS seconds,
      a.interrupted, a.input_method AS input, r.top_colour AS colour,
      r.case_id AS id, c.label, r.case_id = r.submitted_case_id AS correct
    FROM practice_session s
    JOIN attempt a ON a.session_id = s.id
    JOIN recognition r ON r.attempt_id = a.id
    JOIN case_definition c ON c.trainer_id = r.trainer_id AND c.case_id = r.case_id
    WHERE s.account_id = $1 AND (s.trainer_id = $2 OR ($2 = 'pll' AND s.trainer_id = 'ep')) AND a.outcome = 'answered'
    ORDER BY a.presented_at, a.session_id, a.ordinal`, [owner, trainer]);
  return rows;
};
