import type { Express } from 'express';

/** Meta's WhatsApp webhook: the subscription handshake, and inbound events. */
export function registerWhatsappWebhook(app: Express, verifyToken: string): void {
  app.get('/webhooks/whatsapp', (req, res) => {
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
    if (mode === 'subscribe' && token === verifyToken && typeof challenge === 'string') {
      res.type('text/plain').send(challenge);
      return;
    }
    res.sendStatus(403);
  });

  // ponytail: no X-Hub-Signature-256 check yet; that is P3 (feat/p3-webhook-signature), using req.rawBody.
  app.post('/webhooks/whatsapp', (req, res) => {
    req.log.info({ payload: req.body as unknown }, 'whatsapp webhook');
    res.sendStatus(200);
  });
}
