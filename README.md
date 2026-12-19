# Cube Trainer

Run the local backend with Node.js 22 or newer. Install the locked dependencies once with npm ci.

```powershell
npm ci
npm start
```

Open [Cube Trainer](http://127.0.0.1:8000/) and choose **Fundamentals**. Stop the server with Ctrl+C.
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

For another screen, add its HTML, page script, styles and navigation link. The server discovers public HTML, JS and CSS by path. For another recognition drill within Fundamentals, extend `public/trainers/fundamentals.js` and run `npm run db:setup`. Method links expand the dropdown on the homepage. Trainer links open the selected drill.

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

## Local profiles

Run `npm ci` and `npm run db:setup` before restarting the server.
Choose Profiles to select an existing username or create one. The browser remembers your choice
for 30 days. Select the current username to switch profiles or return to guest training.

This is for trusted local use only. Anyone with access can select any profile, see its history
and delete it by confirming the username. No email delivery or password is involved.
The server continues to listen only on 127.0.0.1.

The upgrade keeps verified account IDs and training results. Existing display names become
usernames, with numeric suffixes for duplicates. Pending registrations stay hidden.
Old credential values remain in PostgreSQL but the app no longer reads them.

## Statistics

Sign in, open Statistics and select 4LLL, BH · OsO, Top colour and Median time.
Choose 50 for an independent rolling median of the most recent 50 correct responses per colour.
Use Individual attempts for short histories. The period limits display dates and summary totals.
Windows can include earlier attempts. Times exclude mistakes, accuracy includes them, and both
exclude unfinished or interrupted trials. The authenticated endpoint returns all answered rows
for one trainer. Filtering and aggregation run in the browser.

## Baum–Harris recognition

Run `npm run db:setup` after updating to register BH. Choose Fundamentals → BH.
The labels follow the [ZBTrain edge notation](https://zbtrain.vercel.app/guide/case-names.html).
BH asks for the four-sticker pattern, including CsC. The final step of Fundamentals → 4LLL asks for the BH nickname. The 11 upright patterns exclude Block because the last layer would already be solved.

Advanced last-layer drills are paused until smart cube input is available. Existing attempts remain in History.
Use 1 through 9, 0, - and = in displayed order, or select a mirror pair to drill it alone.

## Unraid with Docker Compose

Use a trusted LAN only. Anyone who can reach the site can select any profile. Keep PostgreSQL private and do not forward the web port to the internet.

Check `docker compose version` on Unraid. If needed install Compose Manager Plus from Apps. Put this branch's source in a dedicated directory such as /mnt/user/appdata/cube-trainer/source. From that directory in the Unraid terminal, replace the sample IP with the server's LAN IPv4 address. On first installation only, generate a dedicated .env file.

```sh
(umask 077; set -C; printf 'UNRAID_IP=192.168.1.50\nCUBE_PORT=8088\nCUBE_PASSWORD=%s\n' "$(openssl rand -hex 32)" > .env)
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 web db
```

Open http://192.168.1.50:8088 with the configured IP and port. Use that exact address for profiles. Check /api/v1/ready and save a practice attempt. Edit .env if the port is occupied and rerun Compose. Keep the same password across updates. To update, replace the source while keeping .env and rerun `docker compose up -d --build`.

PostgreSQL 17 starts empty on first install. It stores profiles and attempts in /mnt/user/appdata/cube-trainer/postgres outside the build directory. The web container applies migrations at startup. Existing Windows data needs a separate transfer. Before upgrades, save a database dump somewhere safe with `docker compose exec -T db pg_dump -U cube_app -d cube_trainer -Fc > cube-trainer.dump` and copy it off the server.
