# Cube Trainer · PostgreSQL design

**Status** The PostgreSQL migrations and catalogue import are implemented. See the [setup guide](../README.md). Signed-in timing and local authentication are implemented. Durable offline sync, event timelines and analysis UI remain future work. See the README for current behaviour.

The unit of recognition history is **one presented question**. An incorrect answer is still a measurement. A retry creates another attempt. Changing a filter, a chart or a case label never rewrites history.

## What a chart needs

For “How is my Ua recognition changing for each top colour?”, select one account, 4LLL, EP and Ua. Order eligible attempts independently within each top colour. Each point in [the worked query](ua-by-colour.sql) is the median of the latest 50 correct, uninterrupted responses of that colour, plotted at the last attempt's presentation time. This is a rolling window, not a daily average.

- Keep sparse colours visible in the legend with their sample count. Do not plot a zero for missing data. The first point needs 50 samples.
- Calculate windows **before** cutting to a display date range. Use the same timezone for date boundaries and axis labels.
- Show accuracy and sample size alongside time. Faster correct answers can conceal a rising error rate. Accuracy uses correct / answered, with skips, interruptions and abandonments reported separately.
- By default compare the same answer pool, timing protocol and display mode. Offer explicit filters for top colour, view, session, device class, input method and trainer revision. Warn when pooling unlike configurations. The example query deliberately includes all answer pools and devices.
- The current trainer randomly selects cases, not views across the entire case set. Do not interpret higher sample counts as better performance.

## Relationships

```mermaid
erDiagram
    account ||--o{ login_session : owns
    account ||--o{ account_token : requests
    account ||--o{ profile : saves
    account ||--o{ practice_session : owns
    profile o|--o{ practice_session : configures
    method ||--o{ trainer : groups
    trainer ||--o{ trainer_revision : versions
    trainer ||--o{ case_definition : defines
    trainer_revision ||--o{ case_view : supplies
    case_definition ||--o{ case_view : varies
    trainer_revision ||--o{ practice_session : runs
    practice_session ||--o{ attempt : contains
    attempt ||--o| recognition : describes
    case_view ||--o{ recognition : presents
    attempt ||--o{ attempt_event : records
```

## Schema conventions

PostgreSQL 15+. All fields required unless marked `?`. PK means primary key, FK means foreign key, UQ means unique. All timestamps are `timestamptz`. Use UTC instants and IANA timezone names. Use UUIDs generated before local writes for sessions, attempts and profiles. Account and authentication IDs are server-issued UUIDs. Store durations as integer microseconds, display milliseconds. Measurement precision depends on the browser.

### Identity and access

| Table | Fields | Constraints and meaning |
|---|---|---|
| account | id uuid PK, email text, display_name text, password_hash text, verified_at timestamptz?, created_at timestamptz, timezone text, preferences jsonb | UQ on lower(trim(email)). Display names can repeat. Use an established Argon2id implementation. |
| login_session | id uuid PK, account_id uuid FK, token_digest bytea UQ, created_at timestamptz, last_seen_at timestamptz, expires_at timestamptz, revoked_at timestamptz? | One per sign-in. Derive last login from created_at. Store only a digest of the opaque cookie token. |
| account_token | id uuid PK, account_id uuid FK, purpose text, token_digest bytea UQ, created_at timestamptz, expires_at timestamptz, consumed_at timestamptz? | Single-use email verification or password reset. Redeem atomically. |
| profile | id uuid PK, account_id uuid FK, trainer_id text FK, name text, settings jsonb, updated_at timestamptz | A saved preset. UQ(account_id, trainer_id, name). Deleting one leaves its historical settings intact. |

Keep login sessions separate from practice sessions. Authorise all reads and writes through the signed-in account, including exports. Never accept an owner ID from the upload as proof of ownership. Use secure HttpOnly cookies in production, CSRF protection for writes and sign-in rate limits. Keep authentication material out of analytics and IndexedDB.

### Catalogue and historical integrity

| Table | Fields | Keys and rules |
|---|---|---|
| method | id text PK, title text | Stable slug, e.g. 4lll. |
| trainer | id text PK, method_id text FK, title text, kind text | Globally unique slug matching current deep links. Initial kind is recognition. |
| trainer_revision | trainer_id text FK, revision integer, definition jsonb, source_commit text, published_at timestamptz | PK(trainer_id, revision). Immutable snapshot of the generator, labels, palette and rendering rules, with a source commit for the implementation. |
| case_definition | trainer_id text FK, case_id text, label text, retired_at timestamptz? | PK(trainer_id, case_id). Stable case slug distinct from display text. |
| case_view | trainer_id text, revision integer, case_id text, view_key text, pattern jsonb | PK on the first four fields. Composite FKs to trainer_revision and case_definition. Pattern records canonical visible positions and values before top-colour substitution. |

The JS catalogue is the authoring source. Publish a new revision only when the drill changes. Import in one transaction, reject conflicting reimports, never overwrite a published revision. Do not derive keys from array offsets. Case IDs are explicit in the trainer definitions. Use deterministic view keys based on the actual pattern within a revision. Preserve the presented answer labels in the revision.

| 4LLL trainer | Proposed case IDs in current display order | Distinct views per case |
|---|---|---|
| eo | four-flip, adj-flip, opp-flip | 1, 4, 2 |
| co | sune, antisune, h, pi, u, t, l | 4, 4, 2, 4, 4, 4, 4 |
| cp | diag, hol, hof, hor, hob | 4, 4, 4, 4, 4 |
| ep | h, z, ua, ub | 4, 8, 16, 16 |

This gives 19 cases and 97 views before applying top colours. CO H and EP H are separate identities. If an answer key is corrected later, retain the original judgement. Any corrected analysis must explicitly name its correction policy.

### Practice history

| Table | Fields | Keys and rules |
|---|---|---|
| practice_session | id uuid PK, account_id uuid FK, trainer_id text, revision integer, profile_id uuid?, started_at timestamptz, ended_at timestamptz?, status text, timezone text, device_class text, app_version text, timing_version integer, settings jsonb | Composite FK to trainer_revision. Status active, completed or abandoned. Enforce same owner and trainer for a linked preset via composite FK to profile(id, account_id, trainer_id) with matching UQ. Clear only profile_id on preset deletion. |
| attempt | id uuid PK, session_id uuid FK, ordinal integer, presented_at timestamptz, finished_at timestamptz?, elapsed_us bigint?, outcome text, interrupted boolean, input_method text?, input_action text?, received_at timestamptz, payload_hash bytea | UQ(session_id, ordinal). Positive ordinal. Outcomes answered, skipped or abandoned. An answer requires elapsed_us and finished_at. Duration nonnegative whenever present. The server assigns received_at and hashes the validated immutable payload. |
| recognition | attempt_id uuid PK FK, trainer_id text, revision integer, case_id text, view_key text, top_colour text, answer_ids text[], submitted_case_id text?, stimulus jsonb, rotation_deg smallint?, generator_context jsonb | Composite FK to case_view and FK (trainer_id, submitted_case_id) to case_definition. Correctness is submitted_case_id = case_id for answered rows. Never trust a client-supplied score. |
| attempt_event | attempt_id uuid FK, event_no integer, offset_us bigint, kind text, details jsonb | PK(attempt_id, event_no). Nonnegative monotonic offsets relative to presentation. Allow only defined event kinds and validated fields. |

Use a deferred constraint trigger on attempt/recognition insertion to check the session's trainer and revision, require one matching detail row for recognition attempts and enforce that only answered rows have a submission. Validate that ordered answer IDs are distinct and contain both the correct case and any submission. Validate enabled cases, top colour and answer pool against the frozen settings and revision. Enforce the same checks on import.

**Session settings** include selected case IDs, selected top colours, rendering mode, answer ordering, randomisation policy, sound, feedback mode and any time limit. Start a new session when these change. Never reference only the current preset.

**Stimulus** stores exactly what appeared. Use a versioned 15-position array in SVG path order 3513–3527, null for masked stickers. The renderer must translate colour IDs using the revision palette. For the verified white-top Ua example the payload is

```json
{
  "format": "last-layer-15-v1",
  "stickers": [
    "white","white","white","white","white","white","white","white","white",
    null,"green","green",null,"blue","red"
  ]
}
```

A rendered sticker is not necessarily a face centre. Record the actual front/right/back/left reference colours and rotation only if the generator supplies them. Keep unknown values absent or null. Do not invent a full cube from a partial view. In future, generator_context can include a scramble, full cubie state, seed and generator version when available.

**Events** include focus loss/return, visibility changes, pause/resume, rejected early input, feedback shown and review ended. Only record recognised trainer actions while a drill is active. No general keyboard logs, raw browser fingerprints or unrelated page activity. Derive review time, gaps, streaks, fatigue and previous-case effects from events and ordinals. Do not store these as competing totals.

## Capture and synchronisation

1. On Start, generate the session ID and freeze the exact settings and revision. Persist locally in IndexedDB. Store guests separately from each signed-in account.
2. Generate an attempt ID and snapshot the stimulus. Arm input on the presentation animation frame after applying the SVG changes. Record the frame time and wall-clock instant. This approximates presentation and does not measure physical display latency.
3. Measure until the first accepted input with a monotonic browser clock. Record input before sound, feedback or networking. Keep raw elapsed time through interruptions and flag the attempt. Never silently remove slow trials.
4. Persist terminal results locally and queue background sync. Keep review events separate so they can arrive later without editing the attempt. On recovery mark an unfinished presented question abandoned with unknown end time if necessary. Never count it as wrong.
5. Upload sessions before attempts. Insert each attempt and its detail atomically. Accept identical replays by UUID and canonical payload hash, reject different payloads under one ID or ordinal. Deduplicate events by their composite key. Accept a late upload into a closed session if its ordinal and ownership are valid. Never sort history by arrival order.
6. Remove queued items only after acknowledgement. On logout isolate any unsynced queue. Guest import is explicit, transactional and replay-safe. Account deletion clears owned server rows by cascade and invalidates local queues so old clients cannot recreate history. Keep shared catalogue revisions. Provide a versioned JSON export plus CSV for tabular analysis.

No attempt rows for pre-tracking practice can be reconstructed. Guest scores remain transient.

## Index plan

PKs and UQs already supply indexes. Start with the following additional B-tree indexes, then check real query plans before adding more.

| Table | Indexed columns | Workload |
|---|---|---|
| practice_session | (account_id, trainer_id, started_at DESC) | Owner history and drill filters |
| practice_session | (profile_id) | Preset deletion |
| attempt | (session_id, presented_at, id) | Time ranges and ordered session history |
| recognition | (trainer_id, case_id, top_colour, attempt_id) | Case and colour filters |
| login_session | (account_id, expires_at) | Device management and revocation |
| account_token | (account_id, purpose, expires_at) | Token invalidation |

Do not index all JSON by default. Promote frequent dimensions to typed columns. For large histories profile the rolling query before adding an owner-scoped analytics projection. Rebuild projections from raw rows. Medians of daily medians do not give an overall median.

## Extension and implementation order

1. Introduce migrations, identity, immutable catalogue imports and constraints. Verify against an empty PostgreSQL instance and repeat the catalogue import.
2. Add account and guest ownership flows. Test two accounts cannot read, attach or replay each other's records.
3. Add local capture, authenticated batch upload and export. Test offline reload, duplicate uploads, delayed events, deleted presets, settings changes and interrupted rounds.
4. Validate the chart query on mixed colours, devices and answer pools. Only then add the chart UI.
5. Future timed solves share practice_session and attempt. Add solve(attempt_id PK FK, puzzle_id, scramble, inspection_us, penalty) and split(attempt_id FK, ordinal, offset_us) with composite PK. Derive adjusted time from raw duration and penalty. Algorithm execution can have its own detail table. Neither needs a fake recognition case.
