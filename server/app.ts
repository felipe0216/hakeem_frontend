import { existsSync } from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { createEntraVerifier, requireUser, type TokenVerifier, type VerifiedUser } from './auth.js';
import type { ServerConfig } from './config.js';
import { historyRouter } from './history/routes.js';
import type { HistoryStore } from './history/store.js';
import { TokenIssueError, directLineUserId, issueDirectLineToken } from './directLineToken.js';
import { rateLimit } from './rateLimit.js';

export interface AppDependencies {
  /** Folder with the built web app. Omitted in tests and in development. */
  staticDir?: string;
  fetchImpl?: typeof fetch;
  /** Replaces Entra token checking in tests. */
  verifyToken?: TokenVerifier;
  /** Where conversations are saved when history is kept on the server. */
  historyStore?: HistoryStore;
}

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

/** Browsers label requests with where they came from; reject ones from other sites. */
const sameOriginOnly: express.RequestHandler = (req, res, next) => {
  const site = req.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  next();
};

export function createApp(config: ServerConfig, dependencies: AppDependencies = {}): Express {
  const { staticDir, fetchImpl } = dependencies;
  const { auth } = config.public;
  // With sign-in on, API routes that act for a user require a valid token.
  const userGuard: express.RequestHandler = auth.enabled
    ? requireUser(
        dependencies.verifyToken ?? createEntraVerifier(auth.tenantId!, auth.canvasClientId!),
      )
    : (_req, _res, next) => next();
  const app = express();
  app.disable('x-powered-by');
  // App Service terminates TLS in front of the app.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // The sign-in return page must be free to talk to the window that opened it.
      crossOriginOpenerPolicy: false,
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

  app.use((req, res, next) => {
    if (req.path !== '/redirect.html') res.set('Cross-Origin-Opener-Policy', 'same-origin');
    next();
  });

  app.use(compression());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/config', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(config.public);
  });

  app.post(
    '/api/directline/token',
    sameOriginOnly,
    rateLimit({ windowMs: 60_000, max: 20 }),
    userGuard,
    async (_req, res) => {
      res.set('Cache-Control', 'no-store');
      if (config.public.agentTransport !== 'directline' || !config.directLineSecret) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      try {
        const user = res.locals.user as VerifiedUser | undefined;
        res.json(await issueDirectLineToken(config, directLineUserId(user?.id), fetchImpl));
      } catch (error) {
        if (!(error instanceof TokenIssueError)) throw error;
        console.error(`Direct Line token request failed: ${error.message}`);
        res.status(502).json({ error: 'The agent could not be reached' });
      }
    },
  );

  if (config.public.history.mode === 'server' && dependencies.historyStore) {
    app.use(
      '/api/history',
      sameOriginOnly,
      rateLimit({ windowMs: 60_000, max: 240 }),
      historyRouter({
        store: dependencies.historyStore,
        retentionDays: config.public.history.retentionDays,
        userGuard,
      }),
    );
  }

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

  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      const status = (error as { status?: number } | null)?.status;
      if (status && status >= 400 && status < 500) {
        // Malformed or oversized request bodies.
        res.status(status).json({ error: 'Bad request' });
        return;
      }
      console.error('Unhandled server error', error);
      if (!res.headersSent) res.status(500).json({ error: 'Internal error' });
    },
  );

  return app;
}
