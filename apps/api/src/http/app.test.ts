import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../logger.js';
import { createApp, type AppOptions } from './app.js';

/** A logger whose JSON lines are collected for assertions. */
function capturedLogger() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger(
    { logLevel: 'info', nodeEnv: 'test' },
    {
      write: (line: string) => {
        lines.push(JSON.parse(line) as Record<string, unknown>);
      },
    },
  );
  return { logger, lines };
}

function makeApp(overrides: Partial<AppOptions> = {}) {
  const { logger, lines } = capturedLogger();
  const app = createApp({
    logger,
    version: '1.2.3',
    readinessChecks: { postgres: () => Promise.resolve(), redis: () => Promise.resolve() },
    ...overrides,
  });
  return { app, lines };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('GET /health', () => {
  it('reports ok and the version without running dependency checks', async () => {
    let checked = false;
    const { app } = makeApp({
      readinessChecks: {
        postgres: () => {
          checked = true;
          return Promise.resolve();
        },
      },
    });
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', version: '1.2.3' });
    expect(checked).toBe(false);
  });
});

describe('GET /ready', () => {
  it('is 200 when every check passes', async () => {
    const res = await request(makeApp().app).get('/ready').expect(200);
    expect(res.body).toEqual({ status: 'ready', checks: { postgres: 'ok', redis: 'ok' } });
  });

  it('is 503 and names the failing check, without leaking the error', async () => {
    const { app, lines } = makeApp({
      readinessChecks: {
        postgres: () => Promise.resolve(),
        redis: () => Promise.reject(new Error('connect ECONNREFUSED secret-host:6380')),
      },
    });
    const res = await request(app).get('/ready').expect(503);
    expect(res.body).toEqual({ status: 'not_ready', checks: { postgres: 'ok', redis: 'down' } });
    expect(res.text).not.toMatch(/secret-host/);
    expect(lines.some((l) => l.check === 'redis' && l.msg === 'readiness check failed')).toBe(true);
  });

  it('treats a hung check as down after the timeout', async () => {
    const { app } = makeApp({
      readinessTimeoutMs: 50,
      readinessChecks: { postgres: () => new Promise<void>(() => undefined) },
    });
    const res = await request(app).get('/ready').expect(503);
    expect(res.body).toEqual({ status: 'not_ready', checks: { postgres: 'down' } });
  });
});

describe('request ids', () => {
  it('generates a UUID and returns it in X-Request-Id', async () => {
    const res = await request(makeApp().app).get('/health');
    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('keeps a safe incoming X-Request-Id', async () => {
    const res = await request(makeApp().app).get('/health').set('X-Request-Id', 'meta-abc_123.4');
    expect(res.headers['x-request-id']).toBe('meta-abc_123.4');
  });

  it('replaces an unsafe incoming X-Request-Id', async () => {
    const res = await request(makeApp().app).get('/health').set('X-Request-Id', 'bad id<script>');
    expect(res.headers['x-request-id']).toMatch(UUID);
  });
});

describe('logging', () => {
  it('logs requests with their id and redacts sensitive headers', async () => {
    const { app, lines } = makeApp();
    await request(app)
      .get('/nope?hub.verify_token=top-secret')
      .set('X-Request-Id', 'req-1')
      .set('Authorization', 'Bearer top-secret')
      .set('X-Hub-Signature-256', 'sha256=top-secret');
    const line = lines.find((l) => l.msg === 'request completed');
    expect(line).toBeDefined();
    expect(line?.level).toBe(40); // warn, for a 404
    expect(line?.req).toMatchObject({ id: 'req-1', url: '/nope' });
    expect(JSON.stringify(lines)).not.toMatch(/top-secret/);
  });

  it('does not log health and readiness probes', async () => {
    const { app, lines } = makeApp();
    await request(app).get('/health');
    await request(app).get('/ready');
    expect(lines.filter((l) => l.msg === 'request completed')).toEqual([]);
  });
});

describe('request bodies', () => {
  function appWithEcho(jsonLimit?: string) {
    return makeApp({
      ...(jsonLimit ? { jsonLimit } : {}),
      registerRoutes: (app) => {
        app.post('/echo', (req, res) => {
          res.json({ body: req.body as unknown, raw: req.rawBody?.toString('utf8') ?? null });
        });
      },
    }).app;
  }

  it('parses JSON and keeps the exact raw bytes', async () => {
    const raw = '{"b": 2,  "a": 1}';
    const res = await request(appWithEcho())
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);
    expect(res.body).toEqual({ body: { b: 2, a: 1 }, raw });
  });

  it('answers malformed JSON with 400', async () => {
    const res = await request(appWithEcho())
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"a":')
      .expect(400);
    expect(res.body).toMatchObject({ error: { code: 'bad_request' } });
  });

  it('answers an oversized body with 413', async () => {
    const res = await request(appWithEcho('1kb'))
      .post('/echo')
      .send({ big: 'x'.repeat(2_000) })
      .expect(413);
    expect(res.body).toMatchObject({ error: { code: 'payload_too_large' } });
  });
});

describe('errors', () => {
  it('answers unknown routes with a JSON 404 that carries the request id', async () => {
    const res = await request(makeApp().app).get('/nope').set('X-Request-Id', 'r-404').expect(404);
    expect(res.body).toEqual({
      error: { code: 'not_found', message: 'Route not found' },
      requestId: 'r-404',
    });
  });

  it('hides internal error details and logs them', async () => {
    const { app, lines } = makeApp({
      registerRoutes: (a) => {
        a.get('/boom', () => {
          throw new Error('database password is hunter2');
        });
      },
    });
    const res = await request(app).get('/boom').expect(500);
    expect(res.body).toMatchObject({
      error: { code: 'internal_error', message: 'Something went wrong' },
    });
    expect(res.text).not.toMatch(/hunter2/);
    expect(lines.some((l) => l.msg === 'request failed')).toBe(true);
  });

  it('handles rejected promises from async routes', async () => {
    const { app } = makeApp({
      registerRoutes: (a) => {
        a.get('/async-boom', async () => {
          await Promise.resolve();
          throw new Error('async failure');
        });
      },
    });
    await request(app).get('/async-boom').expect(500);
  });

  it('keeps an error status of 4xx thrown by a route', async () => {
    const { app } = makeApp({
      registerRoutes: (a) => {
        a.get('/teapot', () => {
          throw Object.assign(new Error('nope'), { status: 418 });
        });
      },
    });
    const res = await request(app).get('/teapot').expect(418);
    expect(res.body).toMatchObject({ error: { code: 'error' } });
  });

  it('passes errors on when the response has already started', async () => {
    const { app } = makeApp({
      registerRoutes: (a) => {
        a.get('/partial', (_req, res, next) => {
          res.write('partial');
          next(new Error('late failure'));
        });
      },
    });
    // Express's final handler closes the socket, so the client sees an aborted response.
    await expect(request(app).get('/partial')).rejects.toThrow(/aborted|socket hang up/);
  });
});

describe('security headers', () => {
  it('sets helmet headers and hides X-Powered-By', async () => {
    const res = await request(makeApp().app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
