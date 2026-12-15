CREATE TABLE attempt (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES practice_session ON DELETE CASCADE,
  ordinal integer NOT NULL CHECK (ordinal > 0),
  presented_at timestamptz NOT NULL,
  finished_at timestamptz,
  elapsed_us bigint CHECK (elapsed_us >= 0),
  outcome text NOT NULL CHECK (outcome IN ('answered','skipped','abandoned')),
  interrupted boolean NOT NULL,
  input_method text,
  input_action text,
  received_at timestamptz NOT NULL DEFAULT now(),
  payload_hash bytea NOT NULL,
  UNIQUE(session_id, ordinal),
  CHECK (outcome <> 'answered' OR (elapsed_us IS NOT NULL AND finished_at IS NOT NULL))
);
CREATE INDEX attempt_history ON attempt(session_id, presented_at, id);
CREATE TABLE recognition (
  attempt_id uuid PRIMARY KEY REFERENCES attempt ON DELETE CASCADE,
  trainer_id text NOT NULL,
  revision integer NOT NULL,
  case_id text NOT NULL,
  view_key text NOT NULL,
  top_colour text NOT NULL,
  answer_ids text[] NOT NULL,
  submitted_case_id text,
  stimulus jsonb NOT NULL CHECK (jsonb_typeof(stimulus) = 'object'),
  rotation_deg smallint CHECK (rotation_deg IN (0,90,180,270)),
  generator_context jsonb NOT NULL DEFAULT '{}',
  FOREIGN KEY (trainer_id, revision, case_id, view_key) REFERENCES case_view,
  FOREIGN KEY (trainer_id, submitted_case_id) REFERENCES case_definition,
  CHECK (array_ndims(answer_ids) = 1 AND cardinality(answer_ids) >= 2),
  CHECK (case_id = ANY(answer_ids) AND submitted_case_id = ANY(answer_ids))
);
CREATE INDEX recognition_filter ON recognition(trainer_id, case_id, top_colour, attempt_id);
CREATE TABLE attempt_event (
  attempt_id uuid NOT NULL REFERENCES attempt ON DELETE CASCADE,
  event_no integer NOT NULL CHECK (event_no > 0),
  offset_us bigint NOT NULL CHECK (offset_us >= 0),
  kind text NOT NULL CHECK (kind IN ('blur','focus','hidden','visible','pause','resume',
    'early_input','feedback','review_end')),
  details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(details) = 'object'),
  PRIMARY KEY (attempt_id, event_no)
);
CREATE TRIGGER freeze_attempt BEFORE UPDATE ON attempt FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER freeze_recognition BEFORE UPDATE ON recognition FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER freeze_event BEFORE UPDATE ON attempt_event FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- Validate the pair at commit so the two inserts can share a transaction.
CREATE FUNCTION check_recognition() RETURNS trigger LANGUAGE plpgsql AS $$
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
     OR (entry.settings->'cases' <@ to_jsonb(entry.answer_ids)) IS NOT TRUE
     OR EXISTS (SELECT 1 FROM unnest(entry.answer_ids) x WHERE NOT EXISTS (
       SELECT FROM case_view v WHERE v.trainer_id = entry.expected
       AND v.revision = entry.version AND v.case_id = x))
  THEN RAISE EXCEPTION 'Invalid recognition details for %', target USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER require_detail AFTER INSERT ON attempt
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_recognition();
CREATE CONSTRAINT TRIGGER validate_detail AFTER INSERT OR DELETE ON recognition
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_recognition();

-- Accept out-of-order uploads while preserving event order within each attempt.
CREATE FUNCTION check_event_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM attempt WHERE id = NEW.attempt_id FOR UPDATE;
  IF EXISTS (SELECT FROM attempt_event WHERE attempt_id = NEW.attempt_id AND
    ((event_no < NEW.event_no AND offset_us > NEW.offset_us) OR
     (event_no > NEW.event_no AND offset_us < NEW.offset_us)))
  THEN RAISE EXCEPTION 'Event time conflicts with sequence' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ordered_events BEFORE INSERT ON attempt_event
FOR EACH ROW EXECUTE FUNCTION check_event_order();
