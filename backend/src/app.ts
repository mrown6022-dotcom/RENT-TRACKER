import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOrigins, env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { apiRouter } from './modules/index.js';
import { healthRouter } from './modules/health/health.routes.js';

function rateLimitHandler(): (req: express.Request, res: express.Response) => void {
  return (_req, res) => {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again shortly.',
      },
    });
  };
}

export function createApp(): Express {
  const app = express();
  const isTest = env.NODE_ENV === 'test';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // 1. Security headers
  app.use(helmet());

  // 2. CORS - explicit origin allowlist only
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  // 3. Body + cookie parsing with a strict size limit
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(cookieParser());

  // 4. NoSQL injection prevention
  app.use(sanitizeRequest);

  // 5. Request logging (development only)
  if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  }

  // 6. Health probes - registered before rate limiting
  app.use(healthRouter);

  // 7. Global API rate limit
  const globalLimiter = rateLimit({
    windowMs: 60_000,
    limit: isTest ? 10_000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler(),
  });
  app.use('/api', globalLimiter);

  // 8. Strict auth-route rate limit (failed attempts count)
  const authLimiter = rateLimit({
    windowMs: 60_000,
    limit: isTest ? 10_000 : 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler(),
  });
  app.use('/api/v1/auth', authLimiter);

  // 9. Routes
  app.use('/api/v1', apiRouter);

  // 10. 404 + central error handler (always last)
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
