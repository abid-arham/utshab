import { bn, showTime } from '../../bangla.js';
import type { Db } from '../../db.js';
import { findNextShowTime } from '../game/schedule.js';
import { getCurrentLeague } from './leaderboard.js';

const MEDALS = ['🥇', '🥈', '🥉'];

/** The morning post for our public channel, or null when no district has stars yet. */
// Districts only: player names need a display name and consent to show it, which we don't ask for yet.
export async function channelPost(db: Db, now = new Date()): Promise<string | null> {
  const { standings, isLastWeek } = await getCurrentLeague(db, now);
  if (standings.length === 0) return null;
  const winners = standings.filter((d) => d.rank === 1).map((d) => d.name);
  const next = await findNextShowTime(db, now);
  return [
    `🏆 জেলা লীগ: ${isLastWeek ? 'গত সপ্তাহের চূড়ান্ত ফলাফল' : 'এই সপ্তাহে এখন পর্যন্ত'}`,
    '',
    ...standings
      .slice(0, 10)
      .map((d) => `${MEDALS[d.rank - 1] ?? `${bn(d.rank)}.`} ${d.name}: ${bn(d.stars)} ⭐`),
    '',
    ...(isLastWeek ? [`অভিনন্দন ${winners.join(' ও ')}! 🎉`] : []),
    'প্রতি জেলার সেরা ১০ জনের ⭐ যোগ হয়।',
    ...(next ? [`পরের কুইজ: ${showTime(next)}। আপনার জেলাকে এগিয়ে নিন!`] : []),
  ].join('\n');
}
