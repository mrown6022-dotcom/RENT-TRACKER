import { Router } from 'express';
import mongoose from 'mongoose';
import { sendSuccess } from '../../utils/apiResponse.js';

export const healthRouter: Router = Router();

/** Liveness probe - cheap, no dependencies. */
healthRouter.get('/health', (_req, res) => {
  sendSuccess(res, {
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

/** Readiness probe - only ready when MongoDB is connected. */
healthRouter.get('/ready', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  if (!dbReady) {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database is not ready',
      },
    });
    return;
  }
  sendSuccess(res, { status: 'ready' });
});
