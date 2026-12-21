import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startFakeMeta, type FakeMeta } from '../../test/fake-meta.js';
import { createMessengerClient, type SendMessage } from './client.js';

describe('messenger client', () => {
  let meta: FakeMeta;
  let send: SendMessage;

  beforeEach(async () => {
    meta = await startFakeMeta();
    send = createMessengerClient({
      pageToken: 'secret-token',
      graphUrl: meta.url,
      retryDelayMs: 1,
    });
  });
  afterEach(() => meta.stop());

  /** The shape of Meta's error answers. */
  const problem = (code: number, extra = {}) => ({
    error: { message: `problem ${String(code)}`, type: 'OAuthException', code, ...extra },
  });

  it('sends text and buttons in the format Meta expects', async () => {
    await send('42', { text: 'খেলবেন?', buttons: [{ title: 'খেলব', payload: 'play' }] });
    expect(meta.sent).toEqual([
      {
        recipient: { id: '42' },
        messaging_type: 'RESPONSE',
        message: {
          text: 'খেলবেন?',
          quick_replies: [{ content_type: 'text', title: 'খেলব', payload: 'play' }],
        },
      },
    ]);
    expect(meta.headers[0]?.authorization).toBe('Bearer secret-token');
  });

  it('leaves buttons out of a plain message', async () => {
    await send('42', { text: 'ধন্যবাদ' });
    expect(meta.sent[0]?.message).toEqual({ text: 'ধন্যবাদ' });
  });

  it.each([
    ['a dropped connection', { status: 0 }],
    ['a server error with no JSON', { status: 502, body: 'Bad gateway' }],
    ['a rate limit', { status: 400, body: problem(613) }],
    ['an error Meta calls temporary', { status: 400, body: problem(99, { is_transient: true }) }],
  ])('tries again after %s', async (_case, failure) => {
    meta.failures.push(failure, failure);
    await send('42', { text: 'hi' });
    expect(meta.headers).toHaveLength(3);
    expect(meta.sent).toHaveLength(1);
  });

  it('gives up after three tries', async () => {
    meta.failures.push({ status: 500 }, { status: 500 }, { status: 500 });
    await expect(send('42', { text: 'hi' })).rejects.toThrow('Meta answered 500');
    expect(meta.headers).toHaveLength(3);
  });

  it('does not repeat a message Meta refuses, and says why', async () => {
    meta.failures.push({ status: 400, body: problem(551) });
    await expect(send('42', { text: 'hi' })).rejects.toMatchObject({
      name: 'SendError',
      code: 551,
      message: 'problem 551',
    });
    expect(meta.headers).toHaveLength(1);
  });
});
