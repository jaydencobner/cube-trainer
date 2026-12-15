# Cube Trainer

Run the local backend with Node.js 22 or newer. There are no external packages to install.

```powershell
npm start
```

Open [Cube Trainer](http://127.0.0.1:8000/) and choose **4LLL**. Stop the server with Ctrl+C.
Use `npm run dev` for automatic server restarts during development.
To change the port in PowerShell, set `$env:PORT = "8080"` before starting.

The backend listens on the local machine only. Opening `index.html` directly still works for offline drills.

## Structure

- `app.js` handles navigation and deep links.
- `trainer.js` runs drills, renders stickers and calculates the current score.
- `trainers/4lll.js` defines the four drills. The browser and Node share the same method list through `trainers/catalogue.js`.
- `backend/server.cjs` serves the public files and dispatches API requests.
- `backend/api.cjs` defines read-only JSON endpoints.

## Local API

| Request | Result |
| --- | --- |
| GET /api/v1/health | Server status |
| GET /api/v1/methods | Methods, trainers and case names |

Rounds run in the browser. No answers, times or scores are sent to the backend or stored between sessions.

## Tests

Run `npm test` from the project root to test the drills and start a temporary HTTP server for integration tests.
