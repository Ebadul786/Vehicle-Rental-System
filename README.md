# DRIVEHAUS – Vehicle Rental Management System (Phase 6)

Full-stack project using React + Vite + Tailwind CSS, Express.js, SQLite (`better-sqlite3`), and JWT authentication.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```powershell
npm install
npm run db:setup
npm run db:test
npm run dev
```

Frontend: `http://localhost:5173`  
API health: `http://localhost:5000/api/health`

Demo credentials (the server adds these automatically when it starts with an empty database; set `SEED_DEMO_DATA=false` to turn that off):
- Admin: `admin@drivehaus.in` / `Admin@123`
- Customer: `customer@drivehaus.in` / `Customer@123`

## Phase 6: Render deployment

See [RENDER_DEPLOYMENT.md](./RENDER_DEPLOYMENT.md). The included `render.yaml` deploys one Node web service, serves the built React app from Express, and stores SQLite on a Render persistent disk mounted at `/var/data`.

**Plan requirement:** this SQLite setup requires a Render plan that supports persistent disks. A free service without a disk has ephemeral storage and is not safe for persistent SQLite customer/booking data.

## Important notes

- Never commit `.env`, production secrets, or a live SQLite database.
- Set a unique `JWT_SECRET` in Render (at least 32 characters); production startup validates it.
- The forgot-password endpoint and contact form are still demo/placeholders; they are not production email workflows.
- An admin dashboard route is not implemented yet. Deployment does not mean every feature is production complete; test all workflows before public use.
