import { asc } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { districts } from '../../schema.js';
import { getOrCreatePlayer, updatePlayer, type Player } from '../players/players.js';
import { getStarBalance, giveWelcomeBonus, WELCOME_STARS } from '../stars/stars.js';
import type { OutboundMessage } from './client.js';
import type { InboundEvent } from './events.js';

/** Bangla digits, e.g. ৩০০. */
const bn = (n: number) => n.toLocaleString('bn-BD');

/** What a player can type, in Bangla or English, and the button payload it stands for. */
const KEYWORDS: Record<string, string> = {
  মেনু: 'menu',
  menu: 'menu',
  স্টার: 'stars',
  star: 'stars',
  stars: 'stars',
  সাহায্য: 'help',
  help: 'help',
};

const MENU_BUTTONS = [
  { title: 'আমার ⭐', payload: 'stars' },
  { title: 'সাহায্য', payload: 'help' },
];

/** Decides the one reply to a message or tap. Every message gets one, as Meta requires. */
export async function respond(db: Db, event: InboundEvent): Promise<OutboundMessage> {
  const player = await getOrCreatePlayer(db, event.senderId);
  if (player.districtId === null) return onboard(db, player, event.payload);

  const typed = event.text?.normalize('NFC').trim().toLowerCase() ?? '';
  const command = event.payload ?? KEYWORDS[typed];
  if (command === 'stars') return stars(db, player);
  if (command === 'help') return HELP;
  return MENU;
}

const MENU: OutboundMessage = { text: 'কী করতে চান?', buttons: MENU_BUTTONS };

const HELP: OutboundMessage = {
  text: [
    'রোজ রাত ৯টা থেকে ১২টা: ১০টি প্রশ্নের কুইজ।',
    'সঠিক উত্তরে ১০ ⭐, আর দ্রুত উত্তর দিলে আরও ৫ ⭐ পর্যন্ত।',
    '',
    'লিখে পাঠাতে পারেন: মেনু, স্টার, সাহায্য।',
  ].join('\n'),
  buttons: MENU_BUTTONS,
};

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
    const gift = joined ? ` উপহার হিসেবে ${bn(WELCOME_STARS)} ⭐ পেলেন!` : '';
    return { ...MENU, text: `আপনার জেলা ${district.name}।${gift}\n\n${MENU.text}` };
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

async function stars(db: Db, player: Player): Promise<OutboundMessage> {
  const balance = await getStarBalance(db, player.id);
  return { text: `আপনার মোট ⭐: ${bn(balance)}`, buttons: MENU_BUTTONS };
}
