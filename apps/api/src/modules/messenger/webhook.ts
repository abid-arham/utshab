import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Express } from 'express';
import { parseEvents, type InboundEvent } from './events.js';

export interface WebhookOptions {
  /** Any string, entered again in the Meta app dashboard. */
  verifyToken: string;
  /** Meta signs every event with this. */
  appSecret: string;
  /** Stores the events. Meta is answered only once this is done, and sends them again if it fails. */
  onEvents: (events: InboundEvent[]) => Promise<void>;
}

/** Meta's Messenger webhook: the subscription handshake, and inbound events. */
export function registerMessengerWebhook(app: Express, options: WebhookOptions): void {
  app.get('/webhooks/messenger', (req, res) => {
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
    if (mode === 'subscribe' && token === options.verifyToken && typeof challenge === 'string') {
      res.type('text/plain').send(challenge);
      return;
    }
    res.sendStatus(403);
  });

  app.post('/webhooks/messenger', async (req, res) => {
    if (!isSigned(req.rawBody, req.get('X-Hub-Signature-256'), options.appSecret)) {
      req.log.warn('messenger webhook with a bad signature');
      res.sendStatus(401);
      return;
    }
    const events = parseEvents(req.body);
    if (events.length > 0) await options.onEvents(events);
    res.sendStatus(200);
  });
}

/** Checks the signature against the exact bytes received, since re-encoded JSON can differ. */
function isSigned(body: Buffer | undefined, signature: string | undefined, secret: string) {
  if (!body || !signature) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const received = Buffer.from(signature);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
