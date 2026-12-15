# Cube Trainer

Run the local backend with Node.js 22 or newer. Install the locked dependencies once with npm ci.

```powershell
npm ci
npm start
```

Open [Cube Trainer](http://127.0.0.1:8000/) and choose **4LLL**. Stop the server with Ctrl+C.
Use `npm run dev` for automatic server restarts during development.
To change the port in PowerShell, set `$env:PORT = "8080"` before starting.

The backend listens on the local machine only. Opening `index.html` directly still works for offline drills.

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

- `app.js` handles navigation and deep links.
- `trainer.js` runs drills, renders stickers and calculates the current score.
- `trainers/4lll.js` defines the four drills. The browser and Node share the same method list through `trainers/catalogue.js`.
- `backend/server.cjs` serves the public files and dispatches API requests.
- `backend/api.cjs` defines read-only JSON endpoints.

## Local API

| Request | Result |
| --- | --- |
| GET /api/v1/ready | PostgreSQL connectivity and catalogue table access |
| GET /api/v1/health | Server status |
| GET /api/v1/methods | Methods, trainers and case names |

Rounds run in the browser. No answers, times or scores are sent to the backend or stored between sessions.

## Tests

Run `npm test` from the project root to test the drills and start a temporary HTTP server for integration tests.
