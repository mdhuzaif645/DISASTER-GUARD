import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './backend/src/config/env.ts';
import { errorHandler } from './backend/src/middleware/errorHandler.ts';
import { apiRouter } from './backend/src/routes/index.ts';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);

  // Security headers configured for Leaflet / CARTO OpenStreetMap tiles & Vite SPA assets
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // Restricted CORS origins (allows same-origin deploys, Cloud Run, localhost, and configured origins)
  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      const host = req.header('Host');
      const matchesHost = Boolean(host && (origin === `https://${host}` || origin === `http://${host}`));
      const allowed =
        matchesHost ||
        env.corsOrigins.includes(origin) ||
        origin.endsWith('.run.app') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:');

      if (allowed) {
        callback(null, { origin: true, credentials: true });
      } else {
        callback(new Error('Origin not allowed by CORS policy'));
      }
    }),
  );

  // Rate limiting for API endpoints (campus NAT-friendly, exempting lightweight health checks)
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.path === '/auth/bootstrap-status',
    message: { error: 'Too many requests, please wait a moment and try again.', code: 'RATE_LIMITED' },
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Safe uploaded attachments serving
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir, { fallthrough: true }));

  app.use('/api', apiLimiter, apiRouter);
  app.use(errorHandler);

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(`DisasterGuard server listening on http://0.0.0.0:${env.port} (${env.nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DisasterGuard server:', err);
  process.exit(1);
});
