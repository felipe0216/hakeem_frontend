import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { ServerConfig } from './config.js';

/** Hosts the browser must reach besides this server. */
function connectSources(config: ServerConfig): string[] {
  const sources = ["'self'"];
  if (config.public.agentTransport === 'directline') {
    sources.push('https://*.botframework.com', 'wss://*.botframework.com');
    if (config.public.directLineTokenEndpoint) {
      sources.push(new URL(config.public.directLineTokenEndpoint).origin);
    }
  }
  if (config.public.auth.enabled) {
    sources.push('https://login.microsoftonline.com');
  }
  return sources;
}

export function createApp(config: ServerConfig, staticDir?: string): Express {
  const app = express();
  app.disable('x-powered-by');
  // App Service terminates TLS in front of the app.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          fontSrc: ["'self'", 'data:'],
          workerSrc: ["'self'", 'blob:'],
          connectSrc: connectSources(config),
          frameSrc: config.public.auth.enabled ? ['https://login.microsoftonline.com'] : ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/config', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(config.public);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (staticDir && existsSync(staticDir)) {
    app.use(
      '/assets',
      express.static(path.join(staticDir, 'assets'), { immutable: true, maxAge: '1y' }),
    );
    app.use(express.static(staticDir, { index: false }));
    // Single-page app: every other GET returns the app shell.
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  return app;
}
