import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import vehiclesRoutes from './routes/vehicles.routes.js';
import bookingsRoutes from './routes/bookings.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import cancellationsRoutes from './routes/cancellations.routes.js';
import customersRoutes from './routes/customers.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import authRoutes from './routes/auth.routes.js';
import { authenticate } from './middleware/auth.middleware.js';
import { getDatabase, initializeDatabase } from './database/database.js';
import { seedIfEmpty } from './database/seed-data.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');
const clientDist = path.join(projectRoot, 'client', 'dist');

if (env.nodeEnv === 'production' && (!env.jwtSecret || env.jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}

const database = getDatabase();

// Ensure the persistent SQLite schema exists before accepting API requests.
initializeDatabase(database);

// A new or wiped database gets the demo accounts and data, so the site is never empty.
if (process.env.SEED_DEMO_DATA !== 'false' && seedIfEmpty(database)) {
  console.log('Empty database: demo data added (admin@drivehaus.in, customer@drivehaus.in).');
}

const app = express();

app.disable('x-powered-by');
// Vehicle photos are hosted on external HTTPS image hosts (Unsplash), so allow them in the CSP.
app.use(helmet({
  contentSecurityPolicy: {
    directives: { 'img-src': ["'self'", 'data:', 'https:'] },
  },
}));
const allowedOrigins = [env.clientOrigin, process.env.RENDER_EXTERNAL_URL]
  .filter(Boolean)
  .join(',')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    // Same-origin requests and server-to-server requests may not send Origin.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    // Unknown origins get no CORS headers (the browser blocks them) instead of a 500 error page.
    return callback(null, false);
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(authenticate);
app.use('/api/auth', authRoutes);
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

if (!(env.nodeEnv === 'production' && fs.existsSync(clientDist))) {
  app.get('/', (_req, res) => {
    res.json({ name: 'Vehicle Rental Management API', status: 'running' });
  });
}
app.use('/api/health', healthRoutes);
app.use('/api/vehicles', vehiclesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/cancellations', cancellationsRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/reports', reportsRoutes);

// In production, Express serves the built React app from the same origin as /api.
if (env.nodeEnv === 'production' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, {
    index: false,
    maxAge: '1d',
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
    },
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  // Client errors (4xx) carry a message meant for the user; only hide unexpected server errors.
  res.status(status).json({
    message: status < 500 || env.nodeEnv !== 'production' ? error.message : 'Internal server error',
  });
});

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`DRIVEHAUS server listening on port ${env.port}`);
});

function shutdown(signal) {
  console.log(`${signal} received; closing server...`);
  server.close(() => {
    try { database.close(); } catch (error) { console.error('Database close failed:', error); }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
