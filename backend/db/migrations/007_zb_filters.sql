CREATE OR REPLACE FUNCTION check_recognition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target uuid;
  entry record;
BEGIN
  IF TG_TABLE_NAME = 'attempt' THEN target := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN target := OLD.attempt_id;
  ELSE target := NEW.attempt_id;
  END IF;
  SELECT a.outcome, s.trainer_id AS expected, s.revision AS version, s.settings,
         t.kind, r.* INTO entry
    FROM attempt a JOIN practice_session s ON s.id = a.session_id
    JOIN trainer t ON t.id = s.trainer_id
    LEFT JOIN recognition r ON r.attempt_id = a.id WHERE a.id = target;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF entry.kind <> 'recognition' AND entry.attempt_id IS NULL THEN RETURN NULL; END IF;
  IF entry.kind <> 'recognition' OR entry.attempt_id IS NULL
     OR entry.expected <> entry.trainer_id OR entry.version <> entry.revision
     OR (entry.outcome = 'answered') <> (entry.submitted_case_id IS NOT NULL)
     OR cardinality(entry.answer_ids) <> (SELECT count(DISTINCT x) FROM unnest(entry.answer_ids) x)
     OR (entry.settings->'colours' ? entry.top_colour) IS NOT TRUE
     OR (entry.settings->'cases' @> to_jsonb(entry.answer_ids)) IS NOT TRUE
     -- A multi-step session includes several stages, but a question offers only its own stage.
     OR (CASE WHEN entry.expected IN ('4lll','zb') THEN
       entry.answer_ids IS DISTINCT FROM ARRAY(
         SELECT item->>'id' FROM trainer_revision rev
         CROSS JOIN LATERAL jsonb_array_elements(rev.definition->'trainer'->'cases')
           WITH ORDINALITY AS items(item, pos)
         WHERE rev.trainer_id = entry.expected AND rev.revision = entry.version
           AND item->>'stage' = split_part(entry.case_id, '-', 1)
           AND (entry.expected <> 'zb' OR (entry.settings->'cases') ? (item->>'id'))
         ORDER BY pos)
       ELSE (entry.settings->'cases' <@ to_jsonb(entry.answer_ids)) IS NOT TRUE
       END)
     OR EXISTS (SELECT 1 FROM unnest(entry.answer_ids) x WHERE NOT EXISTS (
       SELECT FROM case_view v WHERE v.trainer_id = entry.expected
       AND v.revision = entry.version AND v.case_id = x))
  THEN RAISE EXCEPTION 'Invalid recognition details for %', target USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
