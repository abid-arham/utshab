import { createHmac } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../http/app.js';
import { createLogger } from '../../logger.js';
import { registerMessengerWebhook } from './webhook.js';

const app = createApp({
  logger: createLogger({ logLevel: 'fatal', nodeEnv: 'test' }),
  version: 'test',
  readinessChecks: {},
  registerRoutes: (a) => {
    registerMessengerWebhook(a, {
      verifyToken: 'right-token',
      appSecret: 'secret',
      onEvents: () => Promise.resolve(),
    });
  },
});

describe('subscription handshake', () => {
  const handshake = (query: Record<string, string>) =>
    request(app)
      .get('/webhooks/messenger')
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'right-token',
        'hub.challenge': '1158201444',
        ...query,
      });

  it('echoes the challenge when the verify token matches', async () => {
    const res = await handshake({}).expect(200);
    expect(res.text).toBe('1158201444');
  });

  it('refuses the wrong token or mode', async () => {
    await handshake({ 'hub.verify_token': 'wrong-token' }).expect(403);
    await handshake({ 'hub.mode': 'unsubscribe' }).expect(403);
  });
});

describe('event signature', () => {
  // Spacing and escapes are deliberate: the check must use the bytes as sent.
  const body = '{ "object": "page",  "entry": [], "text": "\\u0996" }';
  const sign = (text: string, secret = 'secret') =>
    `sha256=${createHmac('sha256', secret).update(text).digest('hex')}`;
  const post = (text: string) =>
    request(app).post('/webhooks/messenger').set('Content-Type', 'application/json').send(text);

  it('accepts an event signed with the app secret', async () => {
    await post(body).set('X-Hub-Signature-256', sign(body)).expect(200);
  });

  it.each([
    ['tampered body', body.replace('page', 'evil'), sign(body)],
    ['wrong secret', body, sign(body, 'other')],
    ['wrong length', body, 'sha256=abc'],
    ['missing algorithm', body, sign(body).slice(7)],
  ])('rejects a %s', async (_case, text, signature) => {
    await post(text).set('X-Hub-Signature-256', signature).expect(401);
  });

  it('rejects a missing signature, and a body it cannot check', async () => {
    await post(body).expect(401);
    await request(app)
      .post('/webhooks/messenger')
      .set('Content-Type', 'text/plain')
      .set('X-Hub-Signature-256', sign('hello'))
      .send('hello')
      .expect(401);
  });
});
