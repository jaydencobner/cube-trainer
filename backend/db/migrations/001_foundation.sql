CREATE TABLE account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (btrim(email) <> ''),
  display_name text NOT NULL,
  password_hash text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  timezone text NOT NULL DEFAULT 'UTC',
  preferences jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(preferences) = 'object')
);
CREATE UNIQUE INDEX account_email ON account (lower(btrim(email)));

CREATE TABLE login_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
  token_digest bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  revoked_at timestamptz
);
CREATE INDEX login_owner ON login_session(account_id, expires_at);

CREATE TABLE account_token (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
  token_digest bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  consumed_at timestamptz
);
CREATE INDEX token_owner ON account_token(account_id, purpose, expires_at);

CREATE TABLE method (id text PRIMARY KEY, title text NOT NULL);
CREATE TABLE trainer (
  id text PRIMARY KEY,
  method_id text NOT NULL REFERENCES method,
  title text NOT NULL,
  kind text NOT NULL
);
CREATE TABLE trainer_revision (
  trainer_id text NOT NULL REFERENCES trainer,
  revision integer NOT NULL CHECK (revision > 0),
  definition jsonb NOT NULL,
  source_commit text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (trainer_id, revision)
);
CREATE TABLE case_definition (
  trainer_id text NOT NULL REFERENCES trainer,
  case_id text NOT NULL,
  label text NOT NULL,
  retired_at timestamptz,
  PRIMARY KEY (trainer_id, case_id)
);
CREATE TABLE case_view (
  trainer_id text NOT NULL,
  revision integer NOT NULL,
  case_id text NOT NULL,
  view_key text NOT NULL,
  pattern jsonb NOT NULL,
  PRIMARY KEY (trainer_id, revision, case_id, view_key),
  FOREIGN KEY (trainer_id, revision) REFERENCES trainer_revision,
  FOREIGN KEY (trainer_id, case_id) REFERENCES case_definition
);
CREATE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is immutable', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;
CREATE TRIGGER preserve_revision BEFORE UPDATE OR DELETE ON trainer_revision
FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER preserve_view BEFORE UPDATE OR DELETE ON case_view
FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE TABLE profile (
  id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
  trainer_id text NOT NULL REFERENCES trainer,
  name text NOT NULL,
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account_id, trainer_id, name),
  UNIQUE(id, account_id, trainer_id)
);
CREATE TABLE practice_session (
  id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
  trainer_id text NOT NULL,
  revision integer NOT NULL,
  profile_id uuid,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  status text NOT NULL CHECK (status IN ('active','completed','abandoned')),
  timezone text NOT NULL,
  device_class text NOT NULL,
  app_version text NOT NULL,
  timing_version integer NOT NULL CHECK (timing_version > 0),
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
  CHECK (ended_at >= started_at),
  CHECK ((status <> 'active' OR ended_at IS NULL) AND (status <> 'completed' OR ended_at IS NOT NULL)),
  FOREIGN KEY (trainer_id, revision) REFERENCES trainer_revision,
  FOREIGN KEY (profile_id, account_id, trainer_id)
    REFERENCES profile(id, account_id, trainer_id) ON DELETE SET NULL (profile_id)
);
CREATE INDEX practice_history ON practice_session(account_id, trainer_id, started_at DESC);
CREATE INDEX practice_profile ON practice_session(profile_id);
CREATE TRIGGER freeze_session BEFORE UPDATE OF id, account_id, trainer_id, revision, started_at,
  timezone, device_class, app_version, timing_version, settings ON practice_session
FOR EACH ROW EXECUTE FUNCTION reject_mutation();

CREATE FUNCTION check_session_settings() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  selected jsonb;
  available jsonb;
BEGIN
  SELECT r.definition->'palette'->'colours' INTO available
  FROM trainer_revision r JOIN trainer t ON t.id = r.trainer_id
  WHERE r.trainer_id = NEW.trainer_id AND r.revision = NEW.revision AND t.kind = 'recognition';
  IF NOT FOUND THEN RETURN NEW; END IF;
  selected := NEW.settings->'cases';
  IF jsonb_typeof(selected) IS DISTINCT FROM 'array'
    OR jsonb_typeof(NEW.settings->'colours') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'Missing case or colour selections' USING ERRCODE = '23514';
  END IF;
  IF jsonb_array_length(selected) < 2 OR jsonb_array_length(NEW.settings->'colours') < 1
    OR jsonb_array_length(selected) <> (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(selected) x)
    OR EXISTS (SELECT FROM jsonb_array_elements_text(selected) x WHERE NOT EXISTS (
      SELECT FROM case_view WHERE trainer_id = NEW.trainer_id AND revision = NEW.revision AND case_id = x))
    OR EXISTS (SELECT FROM jsonb_array_elements_text(NEW.settings->'colours') c WHERE NOT EXISTS (
      SELECT FROM jsonb_array_elements(available) p WHERE p->>'name' = c))
  THEN RAISE EXCEPTION 'Invalid case or colour selections' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_settings BEFORE INSERT ON practice_session
FOR EACH ROW EXECUTE FUNCTION check_session_settings();
