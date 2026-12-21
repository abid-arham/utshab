import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../http/app.js';
import { createLogger } from '../../logger.js';
import { registerWhatsappWebhook } from './webhook.js';

const app = createApp({
  logger: createLogger({ logLevel: 'fatal', nodeEnv: 'test' }),
  version: 'test',
  readinessChecks: {},
  registerRoutes: (a) => {
    registerWhatsappWebhook(a, 'right-token');
  },
});

const handshake = (token: string) =>
  request(app)
    .get('/webhooks/whatsapp')
    .query({ 'hub.mode': 'subscribe', 'hub.verify_token': token, 'hub.challenge': '1158201444' });

describe('WhatsApp webhook', () => {
  it('echoes the challenge when the verify token matches', async () => {
    const res = await handshake('right-token').expect(200);
    expect(res.text).toBe('1158201444');
  });

  it('refuses the handshake with the wrong token', async () => {
    await handshake('wrong-token').expect(403);
  });

  it('acknowledges an inbound event', async () => {
    await request(app)
      .post('/webhooks/whatsapp')
      .send({ object: 'whatsapp_business_account' })
      .expect(200);
  });
});
