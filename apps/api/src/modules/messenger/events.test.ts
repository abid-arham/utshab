import { describe, expect, it } from 'vitest';
import { parseEvents } from './events.js';

const from = { sender: { id: '42' }, recipient: { id: 'page' }, timestamp: 1_000 };
const body = (...messaging: unknown[]) => ({ object: 'page', entry: [{ id: 'page', messaging }] });
const base = { senderId: '42', sentAt: 1_000 };

describe('parseEvents', () => {
  it.each([
    ['typed text', { message: { mid: 'm1', text: 'hi' } }, { id: 'm1', text: 'hi' }],
    [
      'a quick reply',
      { message: { mid: 'm2', text: 'খেলব', quick_reply: { payload: 'play' } } },
      { id: 'm2', text: 'খেলব', payload: 'play' },
    ],
    ['a sticker', { message: { mid: 'm3', attachments: [{ type: 'image' }] } }, { id: 'm3' }],
    ['a postback', { postback: { mid: 'm4', payload: 'start' } }, { id: 'm4', payload: 'start' }],
    [
      'a postback with no ID',
      { postback: { payload: 'start' } },
      { id: '42-1000', payload: 'start' },
    ],
  ])('reads %s', (_case, event, expected) => {
    expect(parseEvents(body({ ...from, ...event }))).toEqual([{ ...base, ...expected }]);
  });

  it('skips our own messages, receipts and broken events, and keeps the rest', () => {
    const events = parseEvents(
      body(
        { ...from, message: { mid: 'echo', text: 'ours', is_echo: true } },
        { ...from, read: { watermark: 1 } },
        { message: { mid: 'no sender' } },
        null,
        { ...from, message: { mid: 'good', text: 'hi' } },
      ),
    );
    expect(events.map((e) => e.id)).toEqual(['good']);
  });

  it.each([null, 'text', {}, { object: 'instagram', entry: [] }, { object: 'page' }])(
    'finds nothing in %j',
    (odd) => {
      expect(parseEvents(odd)).toEqual([]);
    },
  );
});
