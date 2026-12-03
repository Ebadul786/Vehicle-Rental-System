import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '../..');
dotenv.config({ path: path.join(projectRoot, '.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT || '5000', 10),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseFile: process.env.DATABASE_FILE || './server/database/vehicle_rental.sqlite',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'local-development-secret-change-before-deployment-2026'),
  jwtExpiresSeconds: (() => { const v = process.env.JWT_EXPIRES_IN || '1d'; const m = String(v).match(/^(\d+)(s|m|h|d)$/); if (!m) return 86400; return Number(m[1]) * ({ s:1, m:60, h:3600, d:86400 }[m[2]]); })(),
};
