import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env } from './core/config';
import { logger } from './core/logger';
import { ProblemFilter } from './core/errors';
import { AppModule } from './app.module';
import { WorkerModule } from './worker.module';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

async function bootstrapApi() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false, bodyParser: false, logger: ['error', 'warn'] });
  app.set('trust proxy', 'loopback, uniquelocal');
  app.disable('x-powered-by');
  app.use((req: Request & { id?: string }, res: Response, next: NextFunction) => {
    req.id = (req.headers['x-request-id'] as string) || randomUUID();
    res.setHeader('X-Request-Id', req.id);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    const t = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/v1/health')) return;
      logger.info({ reqId: req.id, method: req.method, path: req.path.replace(/[0-9a-f-]{36}/g, ':id'), status: res.statusCode, ms: Date.now() - t }, 'request');
    });
    next();
  });
  app.use(express.json({ limit: '2mb' }));
  const origins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  app.enableCors({ origin: origins, credentials: false, exposedHeaders: ['X-Request-Id', 'Retry-After', 'Content-Disposition'] });
  app.setGlobalPrefix('api/v1', { exclude: ['media/:name'] });
  app.useGlobalFilters(new ProblemFilter());

  if (env.SERVE_PUBLIC_SITE) {
    // Development only: Nginx serves public_site/current in production.
    const current = join(env.PUBLIC_SITE_DIR, 'current');
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/media/')) return next();
      if (req.path === '/') return res.redirect(302, '/ar/');
      next();
    });
    app.use(
      express.static(current, {
        index: 'index.html',
        redirect: true,
        setHeaders: (res, p) => {
          if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          );
        },
      }),
    );
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/media/')) return next();
      const lang = req.path.startsWith('/fr') ? 'fr' : 'ar';
      const nf = join(current, lang, '404', 'index.html');
      if (existsSync(nf)) return res.status(404).sendFile(nf);
      next();
    });
  }

  app.enableShutdownHooks();
  await app.listen(env.PORT);
  logger.info({ port: env.PORT }, 'api listening');
}

async function bootstrapWorker() {
  const app = await NestFactory.createApplicationContext(WorkerModule, { logger: ['error', 'warn'] });
  app.enableShutdownHooks();
  logger.info('worker started');
}

(env.APP_MODE === 'worker' ? bootstrapWorker() : bootstrapApi()).catch((e) => {
  logger.fatal({ err: e }, 'startup failed');
  process.exit(1);
});
