-- PostgreSQL design example. Bind $1 to the authenticated account UUID.
-- Each row is one chart point. Filter display dates outside this query.
WITH eligible AS (
    SELECT r.top_colour, a.presented_at, a.id, a.elapsed_us,
           row_number() OVER (
               PARTITION BY r.top_colour
               ORDER BY a.presented_at, a.session_id, a.ordinal
           ) AS n
    FROM practice_session AS s
    JOIN attempt AS a ON a.session_id = s.id
    JOIN recognition AS r ON r.attempt_id = a.id
    WHERE s.account_id = $1
      AND s.trainer_id IN ('pll','ep')
      AND r.case_id = 'ua'
      AND r.submitted_case_id = r.case_id
      AND a.outcome = 'answered'
      AND NOT a.interrupted
),
points AS (
    SELECT p.top_colour, p.presented_at, p.n,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY sample.elapsed_us) / 1000.0 AS median_ms
    FROM eligible AS p
    JOIN eligible AS sample
      ON sample.top_colour = p.top_colour
     AND sample.n BETWEEN p.n - 49 AND p.n
    WHERE p.n >= 50
    GROUP BY p.top_colour, p.presented_at, p.n
)
SELECT top_colour, presented_at, n, median_ms
FROM points
ORDER BY presented_at, top_colour, n;
