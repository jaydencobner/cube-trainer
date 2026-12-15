-- Keep existing IDs and historical credentials intact. New profiles use neither
-- credential column. Unfinished registrations are excluded from the picker.
ALTER TABLE account ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE account RENAME COLUMN display_name TO username;
ALTER TABLE account ALTER COLUMN username DROP NOT NULL;
UPDATE account SET username = NULL WHERE verified_at IS NULL;

DO $$
DECLARE
  existing record;
  candidate text;
  suffix integer;
BEGIN
  FOR existing IN SELECT id, coalesce(nullif(btrim(username),''),'Player') AS base
                  FROM account WHERE username IS NOT NULL ORDER BY created_at,id LOOP
    candidate := existing.base;
    suffix := 1;
    WHILE EXISTS (SELECT FROM account WHERE id <> existing.id
      AND lower(btrim(username)) = lower(candidate)) LOOP
      suffix := suffix + 1;
      candidate := left(existing.base, 49-length(suffix::text)) || '-' || suffix;
    END LOOP;
    UPDATE account SET username=candidate WHERE id=existing.id;
  END LOOP;
END $$;
CREATE UNIQUE INDEX account_username ON account(lower(btrim(username)));
ALTER TABLE account ADD CONSTRAINT local_username CHECK (
  (username IS NULL AND email IS NOT NULL AND verified_at IS NULL)
  OR (username IS NOT NULL AND length(btrim(username)) BETWEEN 1 AND 50)
);
