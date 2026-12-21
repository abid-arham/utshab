import { asc } from 'drizzle-orm';
import { bn, showTime } from '../../bangla.js';
import type { Db } from '../../db.js';
import { districts } from '../../schema.js';
import { answerQuestion, resumePlay, startPlay, trialOver, type Step } from '../game/engine.js';
import { findNextPacks, type Topic } from '../game/practice.js';
import { findNextShowTime, findOpenShow } from '../game/schedule.js';
import { boardWeek, getCurrentLeague, getPlayerRank } from '../leaderboard/leaderboard.js';
import {
  anonymisePlayer,
  getOrCreatePlayer,
  updatePlayer,
  type Player,
} from '../players/players.js';
import { getStarBalance, giveWelcomeBonus, WELCOME_STARS } from '../stars/stars.js';
import type { OutboundMessage } from './client.js';
import type { InboundEvent } from './events.js';

/** What a player can type, in Bangla or English, and the button payload it stands for. */
const KEYWORDS = new Map([
  ['খেলব', 'play'],
  ['play', 'play'],
  ['অনুশীলন', 'practice'],
  ['practice', 'practice'],
  ['মেনু', 'menu'],
  ['menu', 'menu'],
  ['স্টার', 'stars'],
  ['star', 'stars'],
  ['stars', 'stars'],
  ['লীগ', 'league'],
  ['জেলা লীগ', 'league'],
  ['league', 'league'],
  ['সাহায্য', 'help'],
  ['help', 'help'],
  ['গোপনীয়তা'.normalize('NFC'), 'privacy'],
  ['privacy', 'privacy'],
  ['মুছে দিন', 'delete'],
  ['delete', 'delete'],
]);

const MENU_BUTTONS = [
  { title: 'কুইজ খেলব', payload: 'play' },
  { title: 'অনুশীলন', payload: 'practice' },
  { title: 'আমার ⭐', payload: 'stars' },
  { title: 'জেলা লীগ', payload: 'league' },
  { title: 'সাহায্য', payload: 'help' },
];

const TOPIC_NAMES: Record<Topic, string> = {
  general: 'সাধারণ জ্ঞান',
  bangladesh: 'বাংলাদেশ',
  cricket: 'ক্রিকেট',
  islam: 'ইসলাম',
  job_exam: 'চাকরির প্রস্তুতি',
  literature: 'সাহিত্য',
  science: 'বিজ্ঞান',
};

/** The payload of an answer button: play, position and choice. */
const ANSWER = /^a:(\d{1,9}):(\d{1,3}):([0-3])$/;

/** Decides the one reply to a message or tap. Every message gets one, as Meta requires. */
export async function respond(
  db: Db,
  event: InboundEvent,
  now = new Date(),
): Promise<OutboundMessage> {
  const player = await getOrCreatePlayer(db, event.senderId);
  const typed = event.text?.normalize('NFC').trim().toLowerCase() ?? '';
  const command = event.payload ?? KEYWORDS.get(typed);
  // These always work, even before joining and after the trial.
  if (command === 'privacy') return PRIVACY;
  if (command === 'delete') return CONFIRM_DELETE;
  if (command === 'delete:yes') {
    await anonymisePlayer(db, player.id);
    return DELETED;
  }
  if (player.districtId === null) return onboard(db, player, event.payload, now);

  // After the trial, the only thing left is to finish a game that has already started.
  const over = await trialOver(db, player.id);
  if (!over) {
    if (command === 'stars') return stars(db, player, now);
    if (command === 'league') return league(db, player, now);
    if (command === 'help') return HELP;
    if (command === 'menu') return MENU;
    if (command === 'play') return playShow(db, player, now);
    if (command?.split(':')[0] === 'practice') {
      return practise(db, player, command.split(':')[1], now);
    }
  }
  const message = await continueGame(db, player, event, command, now);
  if (!over) return message ?? MENU;
  if (!message) return TRIAL_OVER;
  // A result comes with the menu, which has nothing left to offer.
  return message.buttons === MENU_BUTTONS
    ? { text: `${message.text}\n\n${TRIAL_OVER.text}` }
    : message;
}

/** Takes an answer, or repeats the waiting question. Returns null when no game is going on. */
async function continueGame(
  db: Db,
  player: Player,
  event: InboundEvent,
  command: string | undefined,
  now: Date,
): Promise<OutboundMessage | null> {
  const [, playId, position, choice] = (ANSWER.exec(command ?? '') ?? []).map(Number);
  if (playId !== undefined && position !== undefined && choice !== undefined) {
    const tapped = { playId, playerId: player.id, position, choice, tappedAt: event.sentAt };
    const answered = await answerQuestion(db, tapped, now);
    if (answered?.result) {
      const { correct, rightOption } = answered.result;
      const line = correct ? '✅ সঠিক!' : `❌ সঠিক উত্তর: ${rightOption}`;
      return showStepWithRank(db, player, now, answered.next, line);
    }
    // The game closed before this answer: show how it ended.
    if (answered?.next.kind === 'finished') {
      const current = await resumePlay(db, player.id, now);
      return showStepWithRank(db, player, now, current ?? answered.next);
    }
  }
  // Typed text or an old button, perhaps in the middle of a game: ask the question again.
  const current = await resumePlay(db, player.id, now);
  return current && showStep(current);
}

async function playShow(db: Db, player: Player, now: Date): Promise<OutboundMessage> {
  const show = await findOpenShow(db, now);
  const step: Step = show ? await startPlay(db, show.id, player.id, now) : { kind: 'closed' };
  if (step.kind === 'finished') {
    return showStepWithRank(db, player, now, step, 'আজকের কুইজ আপনি খেলে ফেলেছেন।');
  }
  if (step.kind !== 'closed') return showStep(step);
  const next = await findNextShowTime(db, now);
  const when = next ? `পরের কুইজ: ${showTime(next)}।` : 'পরে আবার আসুন।';
  return { text: `এখন কুইজ চলছে না। ${when}`, buttons: MENU_BUTTONS };
}

/** Offers the themes that have a pack left for this player, or starts the next pack of one. */
async function practise(
  db: Db,
  player: Player,
  topic: string | undefined,
  now: Date,
): Promise<OutboundMessage> {
  const packs = await findNextPacks(db, player.id, now);
  const chosen = packs.find((pack) => pack.topic === topic);
  if (chosen) return showStep(await startPlay(db, chosen.gameId, player.id, now));
  if (packs.length === 0) {
    return { text: 'এখন নতুন কোনো অনুশীলন নেই। পরে আবার আসুন।', buttons: MENU_BUTTONS };
  }
  return {
    text: 'কোন বিষয়ে অনুশীলন করবেন?',
    buttons: packs.map((pack) => ({
      title: TOPIC_NAMES[pack.topic],
      payload: `practice:${pack.topic}`,
    })),
  };
}

/** Like `showStep`, but a result also says where the player stands. */
async function showStepWithRank(
  db: Db,
  player: Player,
  now: Date,
  step: Step,
  line?: string,
): Promise<OutboundMessage> {
  const message = showStep(step, line);
  if (step.kind !== 'finished') return message;
  return { ...message, text: message.text + (await rankLine(db, player, now)) };
}

/** Turns a step of the game into a message, below an optional line such as "right!". */
function showStep(step: Step, line?: string): OutboundMessage {
  const above = line ? `${line}\n\n` : '';
  if (step.kind === 'question') {
    const { playId, position, total, text, options } = step;
    return {
      text: `${above}প্রশ্ন ${bn(position + 1)}/${bn(total)}\n${text}`,
      buttons: options.map(({ choice, label }) => ({
        title: label,
        payload: `a:${String(playId)}:${String(position)}:${String(choice)}`,
      })),
    };
  }
  if (step.kind === 'finished') {
    const { correct, total, stars: earned } = step;
    return {
      text: `${above}ফলাফল: ${bn(total)}টির মধ্যে ${bn(correct)}টি সঠিক। ${bn(earned)} ⭐ পেলেন।`,
      buttons: MENU_BUTTONS,
    };
  }
  if (step.kind === 'limit') {
    return { text: 'আজকের সব অনুশীলন খেলে ফেলেছেন। কাল আবার আসুন!', buttons: MENU_BUTTONS };
  }
  if (step.kind === 'trial_over') return TRIAL_OVER;
  return MENU;
}

const MENU: OutboundMessage = { text: 'কী করতে চান?', buttons: MENU_BUTTONS };

/** Meta wants a reply to every message, and ours never mention payment (ADR-002). */
const TRIAL_OVER: OutboundMessage = { text: 'আপনার ফ্রি খেলা শেষ। খেলার জন্য ধন্যবাদ!' };

const HELP: OutboundMessage = {
  text: [
    'রোজ রাতে ১০টি প্রশ্নের কুইজ। অনুশীলন করতে পারেন যেকোনো সময়, দিনে ৪ বার।',
    'সঠিক উত্তরে ১০ ⭐, আর দ্রুত উত্তর দিলে আরও ৫ ⭐ পর্যন্ত।',
    '',
    'লিখে পাঠাতে পারেন: খেলব, অনুশীলন, মেনু, স্টার, লীগ, সাহায্য, গোপনীয়তা।',
  ].join('\n'),
  buttons: MENU_BUTTONS,
};

/** Says only what the code does. When we store or share something new, change this too. */
const PRIVACY: OutboundMessage = {
  text: [
    '🔒 আপনার তথ্য',
    '',
    'আমরা রাখি: Facebook-এর দেওয়া একটি আইডি (আপনার নাম বা ফোন নম্বর নয়), আপনার জেলা, আর আপনার খেলা, উত্তর ও ⭐।',
    'কেন রাখি: কুইজ চালাতে, ⭐ গুনতে আর জেলা লীগের হিসাব করতে।',
    'আপনার পাঠানো মেসেজ আমাদের সার্ভার থেকে ৭ দিনের মধ্যে মুছে যায়, তবে Messenger-এ থেকে যায়।',
    '',
    'আপনার তথ্য মুছতে চাইলে লিখুন: মুছে দিন।',
  ].join('\n'),
  buttons: [
    { title: 'আমার তথ্য মুছুন', payload: 'delete' },
    { title: 'মেনু', payload: 'menu' },
  ],
};

const CONFIRM_DELETE: OutboundMessage = {
  text: 'আপনার আইডি মুছে যাবে, আর আপনার ⭐ ও খেলার হিসাব হারাবেন। এটা আর ফেরানো যাবে না। মুছে দেব?',
  buttons: [
    { title: 'হ্যাঁ, মুছে দিন', payload: 'delete:yes' },
    { title: 'না', payload: 'menu' },
  ],
};

const DELETED: OutboundMessage = {
  text: 'আপনার আইডি মুছে দেওয়া হয়েছে। আগের খেলাগুলো আর আপনার সঙ্গে যুক্ত নয়। আবার খেলতে চাইলে যেকোনো কিছু লিখে পাঠান।',
};

/** Welcome and consent, then division, then district: the 64 districts don't fit in 13 buttons. */
async function onboard(
  db: Db,
  player: Player,
  payload: string | undefined,
  now: Date,
): Promise<OutboundMessage> {
  const [step, value] = payload?.split(':') ?? [];
  const all = await db.select().from(districts).orderBy(asc(districts.name));

  const district = step === 'district' ? all.find((d) => d.id === value) : undefined;
  if (district) {
    const joined = await db.transaction(async (tx) => {
      await updatePlayer(tx, player.id, { districtId: district.id, privacyAcceptedAt: now });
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
    text: 'উৎসবে স্বাগতম! কুইজ খেলুন, ⭐ জিতুন, আর আপনার জেলাকে এগিয়ে নিন।\n\nআপনার জেলা, উত্তর ও ⭐ আমরা সংরক্ষণ করব। বিস্তারিত জানতে লিখুন: গোপনীয়তা।\n\nরাজি থাকলে শুরু করতে আপনার বিভাগ বেছে নিন।',
    buttons: [...new Set(all.map((d) => d.division))].map((division) => ({
      title: division,
      payload: `division:${division}`,
    })),
  };
}

/** The player's place, on a new line. Hidden while a show is open, and empty if they have none. */
async function rankLine(db: Db, player: Player, now: Date): Promise<string> {
  if (await findOpenShow(db, now)) return '\nআপনি কত নম্বরে আছেন, দেখা যাবে রাত ১২টার পর।';
  const { from, to, isLastWeek } = boardWeek(now);
  const rank = await getPlayerRank(db, player.id, from, to);
  if (!rank) return '';
  const places = `সারা দেশে ${bn(rank.national)} নম্বরে, নিজের জেলায় ${bn(rank.district)} নম্বরে`;
  return isLastWeek ? `\nগত সপ্তাহে আপনি ছিলেন ${places}।` : `\nএই সপ্তাহে আপনি ${places}।`;
}

/** The week's top districts and the player's own. */
async function league(db: Db, player: Player, now: Date): Promise<OutboundMessage> {
  const { standings, isLastWeek, showIsOpen } = await getCurrentLeague(db, now);
  const own = standings.find((d) => d.districtId === player.districtId);
  const lines = standings.slice(0, 5).map((d) => `${bn(d.rank)}. ${d.name}: ${bn(d.stars)} ⭐`);
  const text = [
    `🏆 জেলা লীগ, ${isLastWeek ? 'গত সপ্তাহ' : 'এই সপ্তাহ'}`,
    '',
    ...(lines.length > 0 ? lines : ['এখনো কোনো জেলা ⭐ পায়নি।']),
    '',
    own
      ? `আপনার জেলা ${own.name} আছে ${bn(own.rank)} নম্বরে।`
      : 'আপনার জেলা এখনো তালিকায় নেই। খেলে জেলাকে এগিয়ে নিন!',
    'প্রতি জেলার সেরা ১০ জনের ⭐ যোগ হয়।',
    ...(showIsOpen && !isLastWeek ? ['আজকের কুইজের ⭐ রাত ১২টার পর যোগ হবে।'] : []),
  ];
  return { text: text.join('\n'), buttons: MENU_BUTTONS };
}

async function stars(db: Db, player: Player, now: Date): Promise<OutboundMessage> {
  const balance = await getStarBalance(db, player.id);
  const rank = await rankLine(db, player, now);
  return { text: `আপনার মোট ⭐: ${bn(balance)}${rank}`, buttons: MENU_BUTTONS };
}
