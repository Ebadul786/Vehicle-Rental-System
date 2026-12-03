import { Router } from 'express';
import { getDatabase } from '../database/database.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    getDatabase().prepare('SELECT 1').get();
    res.status(200).json({
      status: 'ok',
      service: 'vehicle-rental-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: 'error',
      service: 'vehicle-rental-api',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
