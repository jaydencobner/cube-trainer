-- Keep historical EP sessions and their original labels. Copy nicknames once
-- so a cleared PLL nickname stays cleared on future deployments.
UPDATE account SET preferences = jsonb_set(preferences, '{nicknames,pll}',
  (preferences #> '{nicknames,ep}') || coalesce(preferences #> '{nicknames,pll}', '{}'::jsonb))
WHERE jsonb_typeof(preferences #> '{nicknames,ep}') = 'object';

UPDATE case_definition SET retired_at = now()
WHERE trainer_id = 'ep' AND retired_at IS NULL;
