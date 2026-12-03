# DRIVEHAUS – Phase 6: Render deployment

This phase prepares the existing React + Vite frontend and Express + SQLite API to deploy as **one Render Web Service**. Express serves the production React build and the `/api/*` endpoints from the same origin, so the frontend's relative Axios base URL (`/api`) works in production without the Vite development proxy.

## Important: persistent SQLite storage

The included `render.yaml` uses a paid Render Starter web service with a 1 GB persistent disk mounted at `/var/data`. The database is configured at `/var/data/vehicle_rental.sqlite`. Do not remove the disk or change the database path unless you have migrated/backed up the data.

A Render service without a persistent disk uses an ephemeral filesystem. SQLite data stored there can be lost during deploys, restarts, or instance replacement. Do not use this SQLite configuration for a free web service if you need to keep registrations/bookings. For a free-tier deployment, migrate the database to a supported managed database (for example PostgreSQL) before deploying.

## Deploy with Blueprint (recommended)

1. Push the complete Phase 6 project to a GitHub repository. Include `render.yaml`; do not commit `.env`, `node_modules`, or a real SQLite database.
2. In Render, choose **New + → Blueprint** and connect the repository.
3. Review the service named `drivehaus`. The blueprint provisions the web service, health check, generated `JWT_SECRET`, and persistent disk.
4. Change `CLIENT_ORIGIN` to the exact public URL Render assigns if it differs from `https://drivehaus.onrender.com` (no trailing slash).
5. Deploy. Build command: `npm install && npm run build`; start command: `npm start`.
6. Open `https://YOUR-SERVICE.onrender.com/api/health`. It should return JSON with `status: "ok"` and `database: "connected"`.
7. Open the service root URL. The DRIVEHAUS React website should load. Test registration, login, vehicle listing, and a test booking before sharing the site.

## Manual Render service settings

If creating the service manually:

- **Type:** Web Service
- **Runtime:** Node
- **Root Directory:** leave blank (repository root)
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Disk:** mount path `/var/data`, at least 1 GB

Environment variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_FILE` | `/var/data/vehicle_rental.sqlite` |
| `CLIENT_ORIGIN` | `https://YOUR-SERVICE.onrender.com` |
| `JWT_SECRET` | Generate a unique secret of at least 32 characters; keep it private |
| `JWT_EXPIRES_IN` | `1d` (optional; default is `1d`) |

Generate a secret locally in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never put the production secret in GitHub or in frontend variables such as `VITE_*`.

## Local production-build check

From the repository root:

```powershell
npm install
npm run build
npm start
```

Then open `http://localhost:5000` and `http://localhost:5000/api/health`. For a local production run, set `NODE_ENV=production`, a strong `JWT_SECRET`, and a writable `DATABASE_FILE` before starting.

## What this phase changes

- Express binds to `0.0.0.0` and uses Render's `PORT` environment variable.
- Production Express serves `client/dist` and supports React Router deep links.
- API 404s remain JSON responses; unknown frontend routes return the React app.
- Production startup refuses to run with a missing/short JWT secret.
- CORS supports a comma-separated allowlist; same-origin requests are allowed.
- Graceful shutdown closes the HTTP server and SQLite connection.
- Includes a Render Blueprint, `.env.example`, and this deployment guide.

## Known application limitations (not fixed by deployment configuration)

- The current forgot-password endpoint is a placeholder; it does not send email or complete a password-reset flow.
- The current contact form is a frontend demo and does not send messages to an inbox.
- The frontend links admins to `/admin`, but an admin dashboard route/page is not implemented in this phase.
- Payment integration is not a live payment gateway unless separately configured and tested.
- Deployment does not itself prove all business workflows are production-ready. Test authorization, booking conflicts, cancellation, payments, and reports with realistic data before public use.

## Data backup

Before changing the database path or removing a Render disk, stop writes and download/copy the SQLite database plus its associated WAL/SHM files if present. Keep encrypted backups in a secure location. Never publish the database file in the repository.
