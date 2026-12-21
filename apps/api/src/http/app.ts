import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

declare module 'node:http' {
  interface IncomingMessage {
    /** The exact request body bytes, kept for webhook signature checks. */
    rawBody?: Buffer;
  }
}

export type ReadinessCheck = () => Promise<void>;

export interface AppOptions {
  logger: Logger;
  version: string;
  /** Named dependency checks for /ready, e.g. { postgres, redis }. */
  readinessChecks: Record<string, ReadinessCheck>;
  readinessTimeoutMs?: number;
  jsonLimit?: string;
  /** Feature modules mount their routes here, before the 404 and error handlers. */
  registerRoutes?: (app: Express) => void;
}

/** An incoming X-Request-Id is reused only if it looks safe to log. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

const ERRORS: Record<number, { code: string; message: string }> = {
  400: { code: 'bad_request', message: 'The request could not be read' },
  404: { code: 'not_found', message: 'Route not found' },
  413: { code: 'payload_too_large', message: 'The request body is too large' },
  415: { code: 'unsupported_media_type', message: 'Unsupported content type' },
  500: { code: 'internal_error', message: 'Something went wrong' },
};

function errorBody(status: number, requestId: unknown) {
  const known = ERRORS[status] ?? { code: 'error', message: 'The request failed' };
  return { error: known, requestId };
}

function statusOf(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const { status } = err;
    if (typeof status === 'number' && status >= 400 && status < 600) return status;
  }
  return 500;
}

/** Rejects when `promise` takes longer than `ms`. It does not stop the work itself. */
export async function withTimeout(promise: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Timed out after ${String(ms)} ms`));
    }, ms);
  });
  try {
    await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function createApp(options: AppOptions): Express {
  const { logger, version, readinessChecks } = options;
  const readinessTimeoutMs = options.readinessTimeoutMs ?? 2_000;
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      // Query strings can carry secrets, such as the verify token in Meta's webhook check.
      serializers: {
        req: (req: { url: string }) => ({
          ...req,
          query: undefined,
          url: req.url.split('?')[0],
        }),
      },
      // Probes run every few seconds; logging them would drown everything else.
      autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/ready' },
      customLogLevel: (_req, res, err) => {
        if (err !== undefined || res.statusCode >= 500) return 'error';
        return res.statusCode >= 400 ? 'warn' : 'info';
      },
    }),
  );
  app.use(
    express.json({
      limit: options.jsonLimit ?? '100kb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );

  /** Liveness: the process is up. Never touches dependencies. */
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version });
  });

  /** Readiness: every dependency answers within the timeout. */
  app.get('/ready', async (req, res) => {
    const results = await Promise.all(
      Object.entries(readinessChecks).map(async ([name, check]) => {
        try {
          await withTimeout(check(), readinessTimeoutMs);
          return [name, 'ok'] as const;
        } catch (err) {
          req.log.warn({ err, check: name }, 'readiness check failed');
          return [name, 'down'] as const;
        }
      }),
    );
    const ready = results.every(([, state]) => state === 'ok');
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? 'ready' : 'not_ready', checks: Object.fromEntries(results) });
  });

  options.registerRoutes?.(app);

  app.use((req, res) => {
    res.status(404).json(errorBody(404, req.id));
  });

  const handleError: ErrorRequestHandler = (err: unknown, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status = statusOf(err);
    if (status >= 500) req.log.error({ err }, 'request failed');
    res.status(status).json(errorBody(status, req.id));
  };
  app.use(handleError);

  return app;
}
