import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiLimiter, originGuard } from './middleware/security';
import { apiRouter } from './routes';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // allows public media images to be rendered by the Next.js frontend
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Non-browser tools (curl, Next.js server components) omit Origin.
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept'],
    }),
  );

  if (!env.isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: { ignore: (req) => req.url === '/api/health' },
      }),
    );
  }

  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' })); // accommodates bulk-import confirm payloads
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(originGuard);
  app.use('/api', apiLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
