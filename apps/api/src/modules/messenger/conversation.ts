import { asc } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { districts } from '../../schema.js';
import { getOrCreatePlayer, updatePlayer, type Player } from '../players/players.js';
import { getStarBalance, giveWelcomeBonus, WELCOME_STARS } from '../stars/stars.js';
import type { OutboundMessage } from './client.js';
import type { InboundEvent } from './events.js';

/** Bangla digits, e.g. ৩০০. */
const bn = (n: number) => n.toLocaleString('bn-BD');

/** Decides the one reply to a message or tap. Every message gets one, as Meta requires. */
export async function respond(db: Db, event: InboundEvent): Promise<OutboundMessage> {
  const player = await getOrCreatePlayer(db, event.senderId);
  if (player.districtId === null) return onboard(db, player, event.payload);
  return menu(db, player);
}

/** Welcome, then division, then district: the 64 districts don't fit in 13 buttons. */
async function onboard(
  db: Db,
  player: Player,
  payload: string | undefined,
): Promise<OutboundMessage> {
  const [step, value] = payload?.split(':') ?? [];
  const all = await db.select().from(districts).orderBy(asc(districts.name));

  const district = step === 'district' ? all.find((d) => d.id === value) : undefined;
  if (district) {
    const joined = await db.transaction(async (tx) => {
      await updatePlayer(tx, player.id, { districtId: district.id });
      return giveWelcomeBonus(tx, player.id);
    });
    const next = await menu(db, player);
    const gift = joined ? ` উপহার হিসেবে ${bn(WELCOME_STARS)} ⭐ পেলেন!` : '';
    return { ...next, text: `আপনার জেলা ${district.name}।${gift}\n\n${next.text}` };
  }

  const inDivision = step === 'division' ? all.filter((d) => d.division === value) : [];
  if (inDivision.length > 0) {
    return {
      text: 'আপনার জেলা কোনটি?\n(বিভাগ ভুল হলে যেকোনো কিছু লিখে পাঠান)',
      buttons: inDivision.map((d) => ({ title: d.name, payload: `district:${d.id}` })),
    };
  }
  return {
    text: 'উৎসবে স্বাগতম! কুইজ খেলুন, ⭐ জিতুন, আর আপনার জেলাকে এগিয়ে নিন।\n\nশুরু করতে আপনার বিভাগ বেছে নিন।',
    buttons: [...new Set(all.map((d) => d.division))].map((division) => ({
      title: division,
      payload: `division:${division}`,
    })),
  };
}

async function menu(db: Db, player: Player): Promise<OutboundMessage> {
  return { text: `আপনার মোট ⭐: ${bn(await getStarBalance(db, player.id))}` };
}
