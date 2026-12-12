# DRIVEHAUS – Phase 6: Render deployment

This phase prepares the existing React + Vite frontend and Express + SQLite API to deploy as **one Render Web Service**. Express serves the production React build and the `/api/*` endpoints from the same origin, so the frontend's relative Axios base URL (`/api`) works in production without the Vite development proxy.

## Important: persistent SQLite storage

The included `render.yaml` uses Render's **free** web service. The build step also runs `npm run db:setup`, so every deploy starts with the schema and the demo data (admin `admin@drivehaus.in` / `Admin@123`). The database file is `server/database/vehicle_rental.sqlite`.

The free plan has no persistent disk, so registrations and bookings made on the live site are lost when the service restarts, sleeps or is redeployed, and the demo data comes back. That is fine for a demo. The server also fills an empty or missing database with the demo data when it starts, so the demo accounts are always there (set `SEED_DEMO_DATA=false` to turn this off). To keep data, switch to a paid plan, add a disk (for example mounted at `/var/data`) and set `DATABASE_FILE=/var/data/vehicle_rental.sqlite`.

## Deploy with Blueprint (recommended)

1. Push the complete Phase 6 project to a GitHub repository. Include `render.yaml`; do not commit `.env`, `node_modules`, or a real SQLite database.
2. In Render, choose **New + → Blueprint** and connect the repository.
3. Review the service named `drivehaus`. The blueprint provisions the free web service, health check and generated `JWT_SECRET`.
4. The server also accepts its own Render URL (`RENDER_EXTERNAL_URL`), so `CLIENT_ORIGIN` only needs changing for a custom domain.
5. Deploy. Build command: `npm install --include=dev && npm run build && npm run db:setup`; start command: `npm start`.
6. Open `https://YOUR-SERVICE.onrender.com/api/health`. It should return JSON with `status: "ok"` and `database: "connected"`.
7. Open the service root URL. The DRIVEHAUS React website should load. Test registration, login, vehicle listing, and a test booking before sharing the site.

## Manual Render service settings

If creating the service manually:

- **Type:** Web Service
- **Runtime:** Node
- **Root Directory:** leave blank (repository root)
- **Build Command:** `npm install --include=dev && npm run build && npm run db:setup`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Instance type:** Free

Environment variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_FILE` | `./server/database/vehicle_rental.sqlite` |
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
