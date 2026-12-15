# Cube Trainer

Run the local backend with Node.js 22 or newer. Install the locked dependencies once with npm ci.

```powershell
npm ci
npm start
```

Open [Cube Trainer](http://127.0.0.1:8000/) and choose **4LLL**. Stop the server with Ctrl+C.
Use `npm run dev` for automatic server restarts during development.
To change the port in PowerShell, set `$env:PORT = "8080"` before starting.

The backend listens on the local machine only. Opening `public/index.html` directly still works for offline drills.

## PostgreSQL setup on Windows

Install PostgreSQL 15 or newer. Use a separate database and role for this project. Open **SQL Shell (psql)** as the postgres administrator, connect to the postgres database and run these commands once. The password prompt is interactive.

```sql
CREATE ROLE cube_app LOGIN;
\password cube_app
CREATE DATABASE cube_trainer OWNER cube_app;
CREATE DATABASE cube_trainer_test OWNER cube_app;
```

From the project root in PowerShell, create a private configuration file if you do not already have one.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Replace both CHANGE_ME values with the URL-encoded password. Adjust the port if necessary. Keep .env local. The two URLs must point to the development and test databases respectively. Existing environment variables override .env.

```powershell
npm run db:setup
npm run test:db
npm test
npm start
```

Open [database readiness](http://127.0.0.1:8000/api/v1/ready) to verify the connection. Without DATABASE_URL the static drills still run and readiness returns 503.

Run db:setup again after pulling new migrations or trainer changes. It applies pending SQL and publishes the catalogue in one transaction under a database lock. It does not reset data. Back up the database before upgrades. Add a new numbered migration for schema changes. Editing an applied file fails its checksum check. Increment the affected trainer revision when its definition changes. A shared palette change requires bumping all affected revisions.

Database tests require TEST_DATABASE_URL and create and remove a randomly named schema there. Use a dedicated test database. The [schema notes](docs/database.md) cover the 12 application tables and future recording contract. The additional schema_migration table stores migration checksums.

## Structure

The Node server serves browser files from `public/`. Keep secrets, SQL, tests and server code outside it.

| Location | Responsibility |
| --- | --- |
| `public/index.html` | Homepage with trainer dropdowns |
| `public/trainer.html` | Shared practice screen |
| `public/account.html` | Sign-in and account management |
| `public/pages/` | One entry script per page |
| `public/components/` | Navigation helpers and the reusable SVG cube renderer |
| `public/css/` | Shared base styles and one stylesheet per page |
| `public/training/` | Drill engine, scores, response timing and saving |
| `public/trainers/` | Method definitions and catalogue shared with Node |
| `backend/` | Server, API, accounts, tracking and database migrations |
| `tests/` | Browser logic, HTTP and PostgreSQL tests |

For another screen, add its HTML, page script, styles and navigation link. The server discovers public HTML, JS and CSS by path. For another recognition drill within 4LLL, extend `public/trainers/4lll.js` and run `npm run db:setup`. Method links expand the dropdown on the homepage. Trainer links open the selected drill.

## Local API

| Request | Result |
| --- | --- |
| GET /api/v1/ready | PostgreSQL connectivity and catalogue table access |
| GET /api/v1/health | Server status |
| GET /api/v1/methods | Methods, trainers and case names |

## Recognition timing

Every drill times each question from its first animation frame to the timestamp of the accepted number keydown or button click. This includes your motor response and is an approximation of visual presentation. The server receives integer microseconds. The interface rounds to milliseconds.

- Last shows the most recent response, including mistakes. Correct avg includes only correct answers with no focus or visibility interruption since Start.
- Signed-in sessions send results to POST /api/v1/account/tracking. The stored record includes the case, answer, ordered options, top colour, exact view, timestamps, input method, interruption flag, revision and session settings.
- Change settings ends the session. A visible unfinished question is marked abandoned. Page exits use best-effort keepalive. An abrupt close may leave a session open.
- Saved confirms a database acknowledgement. Network failures retry twice in memory. Wait for Saved before closing. There is no durable offline queue yet. Guest times are session-only, including if the account check fails when starting.
- Signed-in attempts include up to 32 focus and visibility events with microsecond offsets. Open History from the homepage to review your latest 100 attempts, including abandoned rounds.


## Tests

Run `npm test` from the project root to test the drills and start a temporary HTTP server for integration tests.

## Local accounts

After switching to the accounts branch, stop the existing server and run
`npm ci`, `npm run db:setup`, then `npm start`. The existing database schema and
environment file work unchanged. Use http://127.0.0.1:8000/ consistently.

1. Open Account and choose Create account. Enter an email address.
2. With the default local configuration, open the private verification URL printed in the server terminal. No email is sent. Keep terminal output private.
3. Choose a display name and a password of 15–256 characters, then sign in.
4. Open Account again to sign out or delete the account. Deletion requires the current password and removes owned history.
5. Forgot password uses the same delivery channel. Completing a reset invalidates all sessions.

Links expire after 30 minutes. Request another after 45 seconds using the same form.
Sign-in lasts up to 30 days on this browser. Guests can train without an account.
Signed-in training automatically records attempts starting with the next drill.

For a local SMTP test set SMTP_URL and MAIL_FROM as shown in .env.example and restart.
These links point to the local computer. This is a loopback-only development server.
Do not expose it publicly. Deployment needs a trusted HTTPS origin, Secure cookies,
production mail delivery and shared rate limiting. The current limiter is in memory.
Unfinished registrations remain pending until activated. No scheduled cleanup is installed.

## Statistics

Sign in, open Statistics and select EP, Ua, Top colour and Median time.
Choose 50 for an independent rolling median of the most recent 50 correct responses per colour.
Use Individual attempts for short histories. The period limits display dates and summary totals.
Windows can include earlier attempts. Times exclude mistakes, accuracy includes them, and both
exclude unfinished or interrupted trials. The authenticated endpoint returns all answered rows
for one trainer. Filtering and aggregation run in the browser.

## Baum–Harris recognition

Run `npm run db:setup` after updating to register BH. Choose Fundamentals → BH.
The labels follow the [ZBTrain edge notation](https://zbtrain.vercel.app/guide/case-names.html).
BH asks for the four-sticker pattern, including CsC. EP asks for the corresponding
permutation with the corners solved and omits CsC. Its prerequisite link is optional.
Use 1 through 9, 0, - and = in displayed order, or select a mirror pair to drill it alone.
