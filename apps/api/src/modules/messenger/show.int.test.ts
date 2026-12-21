import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { scheduleShow } from '../game/schedule.js';
import { getOrCreatePlayer } from '../players/players.js';
import { createQuestionSet } from '../questions/questions.js';
import { getStarBalance } from '../stars/stars.js';
import type { OutboundMessage } from './client.js';
import { respond } from './conversation.js';

const at = (time: string) => new Date(`2027-01-10T${time}+06:00`);
const midnight = new Date('2027-01-11T00:00:00+06:00');

describe('nightly show in chat', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
    const rows = await db
      .insert(questions)
      .values(
        Array.from({ length: 10 }, (_, i) => ({
          text: `প্রশ্ন নম্বর ${String(i)}?`,
          options: ['ভুল ক', 'ঠিক', 'ভুল খ', 'ভুল গ'] as [string, string, string, string],
          answer: 1,
          topic: 'general' as const,
          difficulty: 1,
          sourceUrl: 'https://example.com',
          status: 'reviewed' as const,
        })),
      )
      .returning();
    const ids = rows.map((q) => q.id);
    const questionSetId = await createQuestionSet(db, 'রাতের কুইজ', ids);
    await scheduleShow(db, { day: '2027-01-10', questionSetId });
    await scheduleShow(db, { day: '2027-02-09', questionSetId, ramadan: true });
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  const send = (senderId: string, what: { payload?: string; text?: string }, now: Date) =>
    respond(db, { id: 'e', senderId, sentAt: now.getTime(), ...what }, now);

  /** Taps the button with this title on an earlier message. */
  function press(who: string, message: OutboundMessage, title: string, now: Date) {
    const button = message.buttons?.find((b) => b.title === title);
    if (!button) throw new Error(`no button "${title}" on: ${message.text}`);
    return send(who, { text: title, payload: button.payload }, now);
  }

  const join = (who: string) => send(who, { payload: 'district:bogura' }, at('20:00:00'));

  it('plays ten questions, with an old button and typed text on the way', async () => {
    const first = await press('ana', await join('ana'), 'কুইজ খেলব', at('21:00:00'));
    expect(first.text).toBe('প্রশ্ন ১/১০\nপ্রশ্ন নম্বর 0?');
    expect(first.buttons).toHaveLength(4);

    const second = await press('ana', first, 'ঠিক', at('21:00:03'));
    expect(second.text).toBe('✅ সঠিক!\n\nপ্রশ্ন ২/১০\nপ্রশ্ন নম্বর 1?');

    // The old button and typed text repeat question 2, with its buttons in the same order.
    const again = { text: 'প্রশ্ন ২/১০\nপ্রশ্ন নম্বর 1?', buttons: second.buttons };
    expect(await press('ana', first, 'ভুল ক', at('21:00:04'))).toEqual(again);
    expect(await send('ana', { text: 'হ্যালো?' }, at('21:00:05'))).toEqual(again);
    // Looking at the menu or stars doesn't lose the game.
    expect((await send('ana', { text: 'স্টার' }, at('21:00:05'))).text).toContain('৩০০');
    expect(await send('ana', { text: 'খেলব' }, at('21:00:05'))).toEqual(again);

    let message = await press('ana', second, 'ভুল ক', at('21:00:06'));
    expect(message.text).toMatch(/^❌ সঠিক উত্তর: ঠিক\n\nপ্রশ্ন ৩\/১০/);
    for (let i = 2; i < 10; i++) message = await press('ana', message, 'ঠিক', at('21:00:06'));
    expect(message.text).toBe(
      '✅ সঠিক!\n\nফলাফল: ১০টির মধ্যে ৯টি সঠিক। ১৩৫ ⭐ পেলেন।\nআপনি কত নম্বরে আছেন, দেখা যাবে রাত ১২টার পর।',
    );

    const { id } = await getOrCreatePlayer(db, 'ana');
    expect(await getStarBalance(db, id)).toBe(300 + 135);
    const replay = await press('ana', message, 'কুইজ খেলব', at('21:10:00'));
    expect(replay.text).toMatch(/^আজকের কুইজ আপনি খেলে ফেলেছেন।\n\nফলাফল: ১০টির মধ্যে ৯টি/);
    expect(await getStarBalance(db, id)).toBe(435);

    // No rank until the show closes, wherever the player looks.
    const stars = (now: Date) => send('ana', { text: 'স্টার' }, now);
    for (const { text } of [message, replay, await stars(new Date(midnight.getTime() - 1))]) {
      expect(text).toContain('রাত ১২টার পর');
      expect(text).not.toContain('সারা দেশে');
    }
    expect((await stars(midnight)).text).toBe(
      'আপনার মোট ⭐: ৪৩৫\nএই সপ্তাহে আপনি সারা দেশে ১ নম্বরে, নিজের জেলায় ১ নম্বরে।',
    );
  });

  it('keeps the league as it was until the show closes', async () => {
    const league = (now: Date) => send('ana', { text: 'লীগ' }, now);
    // Ana earned 135 stars in the test above, at 21:00:06.
    const during = await league(at('23:00:00'));
    expect(during.text).toContain('এখনো কোনো জেলা ⭐ পায়নি।');
    expect(during.text).toContain('আজকের কুইজের ⭐ রাত ১২টার পর যোগ হবে।');
    expect((await league(midnight)).text).toContain('১. বগুড়া: ১৩৫ ⭐');
  });

  it('says when the next show is while none is open', async () => {
    const menu = await join('early');
    expect((await press('early', menu, 'কুইজ খেলব', at('20:59:59'))).text).toBe(
      'এখন কুইজ চলছে না। পরের কুইজ: ১০ জানুয়ারি, রাত ৯:০০।',
    );
    expect((await press('early', menu, 'কুইজ খেলব', midnight)).text).toBe(
      'এখন কুইজ চলছে না। পরের কুইজ: ৯ ফেব্রুয়ারি, রাত ১০:৩০।',
    );
    expect((await press('early', menu, 'কুইজ খেলব', new Date('2027-03-01T12:00:00Z'))).text).toBe(
      'এখন কুইজ চলছে না। পরে আবার আসুন।',
    );
  });

  it('shows the result when the last answer comes after midnight', async () => {
    const first = await press('late', await join('late'), 'কুইজ খেলব', at('23:59:50'));
    const second = await press('late', first, 'ঠিক', at('23:59:55'));
    const end = await press('late', second, 'ঠিক', midnight);
    expect(end.text).toBe(
      'ফলাফল: ১০টির মধ্যে ১টি সঠিক। ১৫ ⭐ পেলেন।\nএই সপ্তাহে আপনি সারা দেশে ২ নম্বরে, নিজের জেলায় ২ নম্বরে।',
    );
  });

  it("answers someone else's button with the menu", async () => {
    const first = await press('owner', await join('owner'), 'কুইজ খেলব', at('21:00:00'));
    await join('other');
    expect((await press('other', first, 'ঠিক', at('21:00:01'))).text).toBe('কী করতে চান?');
  });
});
