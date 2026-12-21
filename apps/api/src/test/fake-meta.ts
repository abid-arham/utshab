import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface SentMessage {
  recipient: { id: string };
  messaging_type: string;
  message: {
    text: string;
    quick_replies?: { content_type: string; title: string; payload: string }[];
  };
}

/** Stands in for Meta's Send API, so tests never message anyone. */
export async function startFakeMeta() {
  const sent: SentMessage[] = [];
  const headers: IncomingHttpHeaders[] = [];
  /** Answers to give before going back to success; 0 drops the connection. */
  const failures: { status: number; body?: unknown }[] = [];
  const server = createServer((req, res) => {
    let text = '';
    req.on('data', (chunk: Buffer) => (text += chunk.toString()));
    req.on('end', () => {
      headers.push(req.headers);
      const failure = failures.shift();
      if (failure?.status === 0) {
        req.socket.destroy();
        return;
      }
      const known = req.method === 'POST' && req.url === '/me/messages';
      if (!failure && known) sent.push(JSON.parse(text) as SentMessage);
      res.writeHead(failure?.status ?? (known ? 200 : 404), { 'content-type': 'application/json' });
      res.end(JSON.stringify(failure?.body ?? { recipient_id: '42', message_id: 'm_1' }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    sent,
    headers,
    failures,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}

export type FakeMeta = Awaited<ReturnType<typeof startFakeMeta>>;
