# Utshab (উৎসব), a WhatsApp quiz that does good. Product plan and Bangladesh sustainability analysis

*Prepared 16 Dec 2026. "Utshab" is a working name taken from the project folder.*

## Context

You want a WhatsApp-based activity for people in Bangladesh:

- Short, low-effort quizzes and games that people feel connected to.
- 5 free games, then **৳150 a month (advertised as "দিনে মাত্র ৫ টাকা", only ৳5 a day)**.
- Players earn **stars** and, at milestones, donate them to real causes.

It has to be compelling enough that people pay, and it has to make business sense in Bangladesh. The project folder is empty, so this starts from scratch.

**Your three decisions (16 Dec 2026):**
1. **Audience:** everyone. A nightly quiz show, district-vs-district rankings, and rotating themed weeks, launched as a Ramadan League.
2. **Donations:** a fixed share of subscription revenue (**10%, i.e. ৳15 of every ৳150**, the example you picked; it can be changed) goes into a donation pool. Players' stars decide which cause gets it. Brands can match it later.
3. **Billing:** ৳150 once a month, auto-renewed through a bKash subscription.

Every other choice below is my call, marked as such, for you to correct.

---

## 1. Verdict: is it sustainable?

**Yes, as a lean, focused business. No, as a mass-market product at ৳150.**

**What it looks like at month 12 (base case, 5,000 paying subscribers):**
- About ৳7.5 lakh a month in revenue.
- About ৳4.8 lakh a month left after VAT, payment fees, WhatsApp fees and the donation. That covers a lean 5–6 person team (about ৳2.2–2.5 lakh a month).
- About **৳75,000 a month to charity**.
- Break-even before advertising is about **2,300–3,100 paying subscribers**.

**Four numbers decide whether it works:**
1. **WhatsApp cost per game of about ৳0.5.** This needs WhatsApp Flows: tap-through screens where a whole game counts as about one billed message. Sending one chat message per question loses about ৳38 per subscriber per month.
2. **Monthly churn of 20–25% or less** (churn is the share of subscribers who cancel each month). At 35% churn, paid ads lose money.
3. **At least 40–50% of new subscribers arriving free**: from the Channel, friend challenges, district rivalry and charity partners.
4. **A second income line (sponsors) by month 6–9.**

**Why anyone would pay ৳150, which is about their whole monthly mobile bill:**
- It won't be trivia itself. Free quiz apps already exist.
- It will be a **nightly shared habit**, **district pride** and **visible good deeds**.
- All three have to be strong.

---

## 2. Research findings that shape the design

| Finding | What it means for Utshab |
|---|---|
| WhatsApp **Channels are one-way**. Followers can only react and vote in polls, and admins can't see who voted. [1] | The game can't run inside a Channel. It runs in a **one-to-one chat with the Utshab WhatsApp Business number (a bot)**. The Channel is where people see tonight's quiz, the leaderboard and proof of donations, plus a link that opens the bot. To players it still feels like "playing from the Channel". |
| There is **no official API for posting to Channels**. Only unofficial third-party tools exist. [2] | Post to the Channel by hand from the WhatsApp app, 2–4 posts a day. Unofficial tools put the number at risk. |
| Since 1 Oct 2026 **Bangladesh is its own price market** on WhatsApp. **Every reply the bot sends is billed** after 1,000 free a month per number: about **$0.0037 (≈৳0.46)**. A marketing message costs about **$0.073–0.084 (≈৳9–10)**. [3][4] | Sending one message per question costs about ৳5 per game, which is the whole daily fee. The design has to minimise billed messages (section 4.3). **Never send daily marketing reminders**; one would cost nearly two days of revenue. |
| People who arrive from a **click-to-WhatsApp ad** get a **free window of up to 7 days**, in which no message is billed. [3] | Players who arrive from ads can use the whole 5-game trial at no messaging cost. |
| Since 15 Jan 2026, Meta has banned general-purpose AI chatbots from WhatsApp. Bots built for one business's own service are allowed. [5] | A scripted quiz bot is fine. AI can be used offline to draft questions, never as an open chat. |
| **bKash Subscription Payment** supports auto-debit on fixed cycles, retries failed charges, sends SMS, and can be cancelled by the user. [6] Fees for wallet payments are about 1.85–2.1%. [7] | Monthly ৳150 auto-renew is supported. bKash sends its own reminder SMS before monthly charges, so we don't pay for WhatsApp reminders. |
| Charging mobile balance through operators: the operator keeps **50–80%**, plus a 5.5% government share and 1% to a social fund. [8] | Not used. |
| **Gambling Prevention Act 2026** (in force 1 Jul 2026): up to 7 years in prison or a ৳5 crore fine for online betting. The Cyber Security Act 2026, s.20, also covers taking part in and promoting gambling. [9] | No cash or gift prizes, no paid-entry contests, no "predict and win". Stars can't be bought, transferred or cashed out. Get a written legal opinion before launch. |
| Average mobile spend per user: Robi **৳145.8/month** (2025), Grameenphone about ৳152. [10] | ৳150 is roughly a whole mobile bill, which is a high bar. |
| Messenger has about **72M users** in Bangladesh. [11] WhatsApp has **40M+** (a vendor estimate, unverified). [12] Messenger bot replies inside its normal reply window are not billed. [13] | Start on WhatsApp as you asked. Messenger is the natural second channel later (bigger and cheaper). |
| Zakat is estimated at **৳20,000–25,000 crore a year**. Digital donations peak in Ramadan, and typical wallet gifts are ৳300–400. [14] | The charity hook is culturally strong. Launch in Ramadan (expected to start **8–9 Feb 2027**). [15] |
| HQ Trivia paid out $6M in prizes from $15M+ of investment and shut down in 2020. [16] Freerice: sponsors pay for each correct answer (10 grains of rice); it has raised about $1.5M since 2010. [17] | Never promise a fixed prize or donation that revenue can't cover. The pool is always a share of real revenue. "Every right answer helps" works, and it needs transparency. |

---

## 3. The product

### 3.1 Promise
**"প্রতিটি সঠিক উত্তরে একটি ভালো কাজ"**: every correct answer is a good deed.
- A nightly 10-question Bangla quiz.
- Your district competes nationally.
- Your stars become real food and relief, with proof.
- No app to download. It runs in WhatsApp and uses very little data.

### 3.2 Why people will pay: four hooks (my design for your "everyone" choice)
1. **A shared ritual: রাত ৯টার কুইজ (the 9 PM quiz).**
   - Everyone gets the same 10 questions. The quiz is open 9 PM to midnight.
   - Results go up in the Channel at 8 AM, so people have something to talk about.
   - During Ramadan it opens at 10:30 PM, after Taraweeh.
2. **Pride: জেলা লীগ (the District League).**
   - Each player represents one of the 64 districts, with weekly and monthly standings.
   - The winning district's local cause gets a bonus from the pool.
   - Regional banter is a strong, good-natured part of Bangladeshi culture.
3. **Meaning: stars become donations.**
   - Milestones turn stars into real donations to causes the player chooses.
   - The theme is **এক বেলার খাবারের টাকা**, the money for one meal. Players fill **shared meals** together: each milestone adds ৳5 to the next meal, and when a meal's full cost is reached it is served and everyone who helped is credited. It is the Bangladeshi version of Freerice.
4. **Belonging: friend and family teams (পরিবার দল, বন্ধু দল) and challenge links.**
   - Expat families on WhatsApp can play together across countries.

### 3.3 Game formats (all low-effort and in WhatsApp)

| Format | How it plays | Cadence |
|---|---|---|
| **রাত ৯টার কুইজ** (nightly show) | 10 multiple-choice questions in one Flow, with a speed bonus | Daily, 9 PM to midnight |
| **অনুশীলন প্যাক** (practice packs) | 7-question themed Flows: cricket trivia, Islamic knowledge, Bangla literature, districts (e.g. কুমিল্লার রসমালাই, বগুড়ার দই), science, job-exam practice | Any time; fair use of 4 a day |
| **ধাঁধা** (riddle of the day) | A free, anonymous poll in the Channel. Subscribers answer in the bot for stars. | Daily, 8 AM |
| **শুক্রবারের মহা কুইজ** (Friday grand quiz) | 15 harder questions. The national and district champions are named in the Channel and choose where a bonus donation goes. | Weekly |
| **ছবি চিনুন / ইমোজি ধাঁধা / শব্দ জট** (picture round / emoji puzzle / word scramble) | Picture rounds (places, food, landmarks), guess the movie, song or proverb from emojis, unscramble a Bangla word in a text box | Rotating, from v1.1 |
| **বন্ধুর চ্যালেঞ্জ** (friend challenge) | Share a link; your friend plays the same 7 questions and you compare scores | Any time, from v1.1 |

Cricket stays as trivia only, with no predictions for rewards. Content avoids party politics and sectarian topics. Every religious question gets a scholar's review.

### 3.4 Stars and milestones (my calibration, adjusted each month)
- **Earning:** 10 ⭐ per correct answer plus up to 5 ⭐ speed bonus. A typical game earns about 90 ⭐. New players get a **300 ⭐ welcome bonus**.
- **Stars are not money.** They can't be bought, transferred or cashed out, and they have no value except as a donation choice. This is the gambling-law safeguard.
- **Milestone:** every **1,000 ⭐ = ৳5 donated** from the pool to the next shared meal of the cause the player picks.
  - **Shared meal (এক বেলার খাবার):** the charity partner sets a meal's real cost, written into the agreement. ৳50 is used here only as an example, not a sourced figure.
  - At ৳50, ten ৳5 contributions fill one meal. The result screen shows "পরের বেলার খাবার: ৳৩৫/৳৫০" (next meal: ৳35 of ৳50).
  - When a meal is full, it is counted as served, and every contributor is credited with a share of it.
  - An engaged subscriber earns about 2,250 ⭐ a month, which is about ৳11 of the ৳15 pool. That leaves about 25% spare for busy months.
  - **Whatever the milestones don't use goes to the monthly community goal** (more shared meals), so the full 10% always reaches charity.
  - **Wording rule:** never tell a player that their ৳5 alone is a meal. Say "you added ৳5 to a meal" or "you helped serve a meal".
- **Endowed progress:** 5 trial games plus the welcome bonus (about 750 ⭐) leaves a player 75% of the way to their first ৳5 contribution.
  - The first contribution unlocks with a subscription: "250 ⭐ more and you add ৳5 to a meal".
- **Badges and shareable impact cards** for WhatsApp Status: "এ বছর আমি ২৬ বেলার খাবারে অংশ নিয়েছি" ("This year I helped with 26 meals"). The card counts meals the player contributed to, not meals they paid for alone.

### 3.5 Causes, partners and trust
- **Partners:** 2–3 registered charities, ideally ones already on bKash's donation list. Sign an agreement (MoU) covering receipts and photo reporting.
- **Seasonal causes:** iftar meals in Ramadan, winter blankets in Dec–Jan, flood relief in Jun–Sep, school supplies in January, plus district causes for League bonuses.
- **Transparency:**
  - A separate bank account for the pool.
  - A monthly public report in the Channel (amount, partner receipts, photos).
  - An annual review by an accountant.
  - The pitch is exact: "৳15 of every ৳150 goes to charity". Never claim more than that.

### 3.6 Player journey
1. **Discover:** a Channel post, a Facebook or Instagram click-to-WhatsApp ad, a friend's challenge link, or a charity partner's post.
2. **Start:** the link opens WhatsApp with "খেলব" ("I'll play") prefilled. The player sends it, picks a district on one screen, and gets 300 ⭐.
3. **Trial:** 5 free games of any type, including the nightly show. After each game they see their score, stars, district rank and progress to their first ৳5 for a shared meal.
4. **Paywall** after game 5: "250 ⭐ more and you add ৳5 to a meal", "দিনে মাত্র ৫ টাকা", and a button that opens a bKash subscription.
5. **Daily loop:** 8 AM results and riddle in the Channel → 9 PM show → optional practice packs.
6. **Milestone:** choose a cause, get a confirmation, and share an impact card to Status.
7. **Monthly:** the Channel impact report.
8. **Renewal:** bKash auto-renews and sends its own SMS beforehand. Sending **"বাতিল"** ("cancel") stops renewal at any time; access lasts until the end of the paid month.

```
 Nightly show (Flow screen)           Result (last Flow screen)
┌──────────────────────────────┐    ┌──────────────────────────────┐
│ উৎসব · রাত ৯টার কুইজ   ৩/১০    │    │ আজকের স্কোর: ৮/১০   +৯৫ ⭐      │
│ দ্রুত উত্তরে বোনাস ⭐            │    │ জেলায়: বগুড়া #১২ · দেশে #১,৪০৪   │
│ "রূপসী বাংলা" কাব্যগ্রন্থের কবি কে?   │    │ পরের ৳৫: ৭৫০/১০০০ ⭐             │
│ ○ কাজী নজরুল ইসলাম             │    │ ▓▓▓▓▓▓▓░░░                    │
│ ○ জীবনানন্দ দাশ                 │    │ [ বন্ধুকে চ্যালেঞ্জ দিন ]          │
│ ○ জসীমউদ্দীন                    │    │ [ আরেকটা খেলি ]                 │
│ ○ সুকান্ত ভট্টাচার্য               │    └──────────────────────────────┘
│ [ পরের প্রশ্ন → ]               │
└──────────────────────────────┘
 Paywall (chat message after game 5)
 "আপনার ৫টি ফ্রি খেলা শেষ! আর ২৫০ ⭐ হলেই এক বেলার খাবারে আপনার প্রথম ৳৫ যোগ হবে।
  দিনে মাত্র ৫ টাকা (মাসে ৳১৫০, bKash অটো-রিনিউ) · প্রতি ৳১৫০-এর ৳১৫ যায় দানে
  [ সাবস্ক্রাইব করুন ]  [ পরে ]"
```

What the sketch says:
- **Question screen:** "Utshab · 9 PM quiz, 3 of 10. Speed bonus ⭐. Who wrote the poetry collection *Rupashi Bangla*?" (four poets) "[Next question →]"
- **Result screen:** "Today's score 8/10, +95 ⭐. In district: Bogura #12 · nationally #1,404. Next ৳5: 750/1000 ⭐." "[Challenge a friend] [Play another]"
- **Paywall:** "Your 5 free games are done! 250 more ⭐ and your first ৳5 is added to a meal. Only ৳5 a day (৳150 a month, bKash auto-renew). ৳15 of every ৳150 goes to charity. [Subscribe] [Later]"

### 3.7 Content operations
- **Question bank:** 3,000 checked questions at launch, then about 1,000 new ones a month.
- **Pipeline:** AI draft from curated sources → Bangla editor → fact check with a saved source link → tags (topic, difficulty, district) → schedule.
- **Safeguards:** a "report this question" option on every game, and a 4-week buffer of scheduled questions.
- **2027 calendar:**
  - Ramadan League: about 8/9 Feb to 10/11 Mar. Ekushey (21 Feb) falls inside it.
  - Independence Day: 26 Mar.
  - **Pohela Boishakh public launch: 14 Apr.**
  - Eid ul-Adha: around mid-May.
  - Flood-relief season: Jun–Sep.
  - Cricket weeks: during series and the BPL.
  - Victory Day: 16 Dec.
  - Winter drive: Dec–Jan.

### 3.8 Goals, non-goals, anti-goals
- **Goals:** a nightly habit; 5,000+ paying subscribers within 12 months of launch; real donations that can be checked every month.
- **Non-goals (v1):** prizes, predictions, a downloadable app, English-first content, a general AI chat, charging mobile balance.
- **Anti-goals** (failure even if the numbers work):
  - Players feel tricked by auto-renew or by the donation claims.
  - Any donation that can't be proven.
  - Partisan or divisive content.
  - Growth bought with spammy WhatsApp messages.

---

## 4. How it gets built (MVP)

### 4.1 Approaches considered

| Approach | What the player sees | Billed messages per game | Decision |
|---|---|---|---|
| **A. WhatsApp Flows** | Tap-through question screens inside the chat | about 1–1.2 (≈৳0.5) | **Chosen (my call):** stays inside WhatsApp, and the cost works |
| B. Plain chat, one message per question | Chatting with a quizmaster using buttons | about 11 (≈৳5) | Rejected: costs more than the daily fee |
| C. Web mini-game opened from a link | A web page in WhatsApp's built-in browser | about 1, plus hosting | Later: richer games and reusable on Messenger, but players leave WhatsApp |

### 4.2 Components (stack is my call)
- **WhatsApp Cloud API**, used directly with Meta (no reseller fees). Needs Meta Business verification and a dedicated phone number.
- **Flows endpoint:** the encrypted server connection that serves question screens, records answer timing on the server, and scores the game. Built in Node.js + TypeScript, because Meta's Flows endpoint example is in Node.
- **Game engine and scheduler:** nightly show, practice packs, the trial counter (5 games), fair use (1 show + 4 packs a day), and a star ledger that is only ever added to (an audit trail).
- **bKash subscription integration:**
  - A payment page reached from a link button in the chat → the bKash subscription agreement → callback and status sync → cancellation.
  - **Fallback** if subscription onboarding is slow: a one-time ৳150 bKash checkout for a 30-day pass.
- **Leaderboards:** daily, weekly, district and friends, kept in Redis.
- **Admin:** questions imported from Google Sheets for the MVP, plus a small admin page for causes, the donation pool and ledger, and a leaderboard export for Channel posts.
- **Data:** PostgreSQL for players, subscriptions, payments, questions, games, plays, the star ledger, donations, causes, the monthly donation pool and analytics events. Dashboards in Metabase.
- **Hosting:** Singapore region.

### 4.3 Cost rules built into the design
1. **One Flow message per play session.** Results show on the Flow's last screen, with no separate results message.
2. **No daily marketing messages.** The free Channel does the announcing. At most one win-back message (৳9) per lapsed trial user. Keep it only if 3% or more of them convert; it breaks even at about 2.3%.
3. **Click-to-WhatsApp ads** for acquisition, so the trial falls inside the 7-day free window.
4. Record Meta's per-message pricing data from its delivery reports, and **track the actual cost per game** on the dashboard.

### 4.4 Technical test in week 1 (before the full build)
Confirm the following:
- (a) One server-driven Flow can serve 10 questions by returning the same screen with new data each time, plus "play again".
- (b) Screen-to-screen traffic inside a Flow **is not billed as messages**.
- (c) Bangla text and images render well on low-end Android phones.
- (d) bKash's subscription checkout works inside WhatsApp's built-in browser.
- (e) Each question takes under 1.5 s from Bangladesh networks.

If (a) or (b) fails, the fallback is to batch 10 questions into one Flow screen. If that also fails, move to approach C.

### 4.5 MVP scope (for Ramadan) vs later
- **MVP:** start and district pick, nightly show, 3 practice themes, the 5-game trial, paywall, bKash monthly subscription, stars and milestones with 3 causes, impact card (text), national and district leaderboards, admin, analytics.
- **v1.1 (Boishakh):** friend challenges, teams, Friday grand quiz, picture, emoji and word formats, image impact cards, sponsor matching.
- **v1.2+:** Nagad, card payments for expats, Messenger, web mini-games, B2B and company-charity quiz campaigns.

---

## 5. Roadmap (dated)

| Phase | Dates | Work |
|---|---|---|
| 0. Set up and validate | 16 Dec – 3 Jan | **Start bKash merchant and subscription onboarding first; it is the slowest step.** Also: trade licence and VAT registration, written legal opinion (gambling law), Meta Business verification, charity agreements, launch the Channel with a free daily riddle poll, interview 20–30 target users, week-1 technical test |
| 1. Build MVP | 4 – 31 Jan | Section 4.5 MVP; seed 3,000 questions, including Ramadan content |
| 2. Closed beta | 1 – 7 Feb | 200–500 testers (friends, partner audiences, small ad budget). Meta's 1,000 free messages a month covers most of the beta |
| 3. Soft launch: **Ramadan League** | ~8/9 Feb – 10/11 Mar | Iftar-meal cause; 10:30 PM show; small ad budget; measure gate G1 |
| 4. Learn and fix | 12 Mar – 13 Apr | Improve the paywall and retention; gate G2 data |
| 5. Public launch: **Pohela Boishakh** | 14 Apr 2027 | District League Season 1, teams, friend challenges (v1.1) |
| 6. Grow | May – Sep 2027 | Sponsors, Nagad, job-exam and cricket weeks, flood-relief season, Messenger pilot |
| 7. Decide | Oct 2027 | Scale, or pivot (gate G3) |

The build window of about 4 weeks is tight. If bKash onboarding or Meta verification slips, run Ramadan with the one-time-checkout fallback, or make Ramadan the beta and Boishakh the launch.

---

## 6. Sustainability analysis (numbers in ৳; ৳123 = $1)

### 6.1 Market size
| Layer | Size | Basis |
|---|---|---|
| Population | ~178M | DataReportal, Oct 2026 [18] |
| Internet users | 82.8M (Oct 2025) → ~95M (late 2026) | DataReportal [18] |
| Messenger / WhatsApp users | ~72M / 40M+ | NapoleonCat [11] / vendor estimate, unverified [12] |
| **Reachable**: adult WhatsApp users with their own bKash who are open to paid digital fun or learning | **~2–4M** | My estimate: 40M × ~50% × 10–20% |
| Year-1 target | 5,000 paying (0.1–0.25% of reachable) | Target |

### 6.2 Willingness to pay: what people already pay
| Product | Price |
|---|---|
| Toffee (streaming) | ৳30 / 30 days [19] |
| Bongo (streaming) | ৳50–66 / month [19] |
| Spotify Premium | ৳199–219 / month (Student ~৳109; Mini ৳45/week) [20] |
| Average monthly mobile spend | ৳146–152 [10] |
| **Utshab** | **৳150 / month** |

Reading: ৳150 is priced above local streaming and below Spotify. Fun alone won't justify it; the ritual, pride and charity have to.

### 6.3 Per paying subscriber, per month
| Line | ৳ | Basis |
|---|---|---|
| Price | 150.0 | Your decision |
| VAT (15%, included in the price) | −19.6 | 150 × 15/115. Could be 0 if the proposed VAT exemption for startups applies [21]; check with a tax adviser |
| bKash fee (~2%) | −3.0 | 1.85–2.1% [7] |
| WhatsApp messages | −16.4 | about 36 billed messages × ৳0.455 |
| Donation pool (10%) | −15.0 | Your decision |
| **Left over (contribution)** | **96.0 (64%)** | |

A trial user costs about ৳2.7 in messages, or nothing if they arrived from a click-to-WhatsApp ad.

### 6.4 Make-or-break: billed messages per game (30 games a month)
| Design | Messages per game | WhatsApp cost per month | Left over per subscriber |
|---|---|---|---|
| **Flows, results inside the Flow (chosen)** | ~1.2 | ৳16 | **৳96** |
| Plain chat, one message per question | ~11 | ৳150 | **−৳38** |
| Flows plus a daily marketing reminder | ~1.2 + 1 | ৳16 + ৳270 | **−৳174** |

### 6.5 Fixed costs and break-even (Dhaka estimates)
| Item | ৳/month |
|---|---|
| Backend developer | 80,000 |
| 2 part-time Bangla content editors | 50,000 |
| Community and Channel manager | 35,000 |
| Islamic content reviewer (part-time) | 15,000 |
| Servers, database, tools | 25,000 |
| Legal, accounting, licences (spread monthly) | 15,000 |
| **Total** | **≈ 2,20,000** |

- Break-even before advertising: 2,20,000 ÷ 96 ≈ **2,300 subscribers**. At ৳3 lakh of costs it is about 3,100.
- If you build it yourself, cash costs fall by about ৳80,000 a month.

### 6.6 Acquisition and lifetime value
**Assumptions to measure in the beta:**
- Each trial start from ads costs about ৳15 (range ৳10–25).
- 5% of trial players subscribe (range 3–8%).
- So **each paying subscriber from ads costs about ৳300**.

**Lifetime value** is the total contribution one subscriber brings before they cancel. CAC is what it costs to win one paying subscriber; "blended" means averaged over ad and free sources.

| Monthly churn | Average lifetime | Lifetime value (৳96/month) | Value ÷ ad cost (৳300) | Value ÷ blended cost (৳150, half from free sources) |
|---|---|---|---|---|
| 15% | 6.7 months | ৳640 | 2.1 | 4.3 |
| 25% | 4.0 months | ৳384 | 1.3 (thin) | 2.6 |
| 35% | 2.9 months | ৳274 | 0.9 (loses money) | 1.8 |

### 6.7 Month-12 scenarios (before sponsor income)
| | Conservative | **Base** | Optimistic |
|---|---|---|---|
| Paying subscribers | 1,500 | **5,000** | 15,000 |
| Revenue per month | ৳2.25 lakh | **৳7.5 lakh** | ৳22.5 lakh |
| Left over after per-subscriber costs (৳96 each) | ৳1.44 lakh | **৳4.8 lakh** | ৳14.4 lakh |
| Fixed costs | ৳2.2 lakh | ৳2.5 lakh | ৳4.0 lakh |
| Result before advertising | −৳0.76 lakh | **+৳2.3 lakh** | +৳10.4 lakh |
| To charity per month | ৳22,500 | **৳75,000** | ৳2.25 lakh |

**After the advertising needed to stay at 5,000 subscribers** (half from ads at ৳300 each):

| Monthly churn | Subscribers to replace each month | Ad spend per month | Monthly result |
|---|---|---|---|
| 15% | 750 | ৳1.1 lakh | **+৳1.2 lakh** |
| 25% | 1,250 | ৳1.9 lakh | **+৳0.4 lakh** |
| 35% | 1,750 | ৳2.6 lakh | **−৳0.3 lakh** |

**Retention is the business.** Sponsors (branded weeks, matched donations, about ৳50k–3 lakh per campaign, an estimate) are the upside that turns "thin" into "healthy".

### 6.8 Competition
- **Free quiz apps** from Nagorik Technologies: Quizgiri, Jeeto, and Tukhor (prize tournaments, now riskier under the 2026 law). [22]
- **QuizMuiz,** a paid quiz with the same price model: its "Helio Eid" quiz (May–Jun 2026) charged a "weekly subscription fee of BDT 35" through bKash, roughly ৳150 a month. Seen only in search-result text. [25]
- **Seasonal newspaper and TV Ramadan quizzes.**
- **Paid exam-prep apps.**
- **Freerice:** global and English-only.

Utshab's edge: no app download, Bangla-first, district pride, verifiable impact, and a nightly shared show.

---

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| People won't pay ৳150 | Test the paywall copy in the beta and strengthen the hooks. If gate G1 is missed, consider a weekly pass (your call; it changes your price). |
| WhatsApp price or policy changes (two changes in 18 months) | Flows keep the message count low. Monitor monthly. Messenger as a second channel. |
| The number gets flagged for spam | Only respond to people who opted in by messaging first. No unsolicited messages. |
| Gambling-law exposure | No prizes and no cash value for stars. Written legal opinion before launch. |
| Distrust of charity claims | Separate account, partner receipts, monthly public report, exact wording. |
| Distrust of auto-debit, failed payments | Clear consent screen, bKash's own SMS, one-word cancel, a polite utility message on failure (about ৳0.46). |
| Content mistakes or sensitivity | Editor and scholar review, a report button, no politics. |
| Cheating | Answer timing on the server, shuffled options, a large question bank, leaderboards revealed after the show closes, checks for unusual scores. |
| Novelty fades (as with HQ Trivia) | Seasons, rotating formats, the event calendar. |
| Relying on one payment method | Add Nagad in months 4–6, and cards for expats. |
| Handling personal data | Collect only the WhatsApp number, display name and district. Publish a privacy notice in Bangla, delete data on request, and check current Bangladesh data-protection law before launch. |

---

## 8. Success gates and kill criteria (my proposed thresholds)

| Gate | When | Target |
|---|---|---|
| G0: does the Channel attract people? | by 31 Jan 2027 | 3,000+ Channel followers (organic, plus at most ৳20k of ads); 10%+ vote on the daily poll |
| G1: beta and early Ramadan | first 2 Ramadan weeks | 35%+ finish all 5 trial games; **5%+ of trial players subscribe** (3% minimum); 50%+ of payers play 4 or more of their first 7 nights |
| G2: after Ramadan | by 30 Apr 2027 | Month-2 renewal 70% or more; WhatsApp cost per game ৳1 or less; 40%+ of new subscribers from free sources |
| G3: ready to scale | Sep 2027 | 3,000+ paying subscribers, contribution covering fixed costs, at least one signed sponsor |

**Pivot if** fewer than 2% of trial players subscribe after three paywall revisions, or churn stays above 40% for two months. The pivot options are:
- a free, sponsor-funded model (Freerice-style, plus company-charity quiz campaigns), or
- narrowing to a paid job-exam practice track (2.9–3.7 lakh people apply for each BCS exam [23]).

---

## 9. Starting budget (Dec 2026 – Mar 2027, ~3.5 months; estimates)

| Item | ৳ |
|---|---|
| Team (৳2.2 lakh × 3.5) | 7.7 lakh |
| Company setup, legal opinion, licences | 0.5–1 lakh |
| Ads for the beta and Ramadan launch | 1.5–3 lakh |
| Donation float (guarantees month-1 donations) | 0.3 lakh |
| Contingency (15%) | 1.5–1.8 lakh |
| **Total** | **≈ ৳11.5–14 lakh (~$9–11.5k)**; about ৳2.8 lakh less if you build it yourself |

---

## 10. Verification (how we'll know the plan holds)
- **Week 1:** the technical test (section 4.4). Each of (a)–(e) passes or fails, with measured latency and billed-message counts from Meta's delivery reports.
- **Beta and Ramadan:** the dashboard tracks:
  - trial completion, trial-to-paid, retention over 7 and 30 days, and churn;
  - **actual cost per game**, from Meta's per-message pricing data;
  - bKash payment success and renewal rates.
- Compare each against gates G0–G3.
- **Donation ledger:** the monthly pool equals 10% of revenue that bKash confirms. Check it against the bank statement and partner receipts before each Channel report.
- **Recheck before launch:**
  - Meta's official Bangladesh rate card (third-party sources differ slightly);
  - bKash subscription access and fees for our merchant category;
  - whether the startup VAT exemption applies;
  - the legal opinion.

## 11. When you approve
1. Save this plan as `/run/media/arham/Dump/project-utshab/docs/utshab-plan.md` (the folder is currently empty). I can also publish it as a private web page you can share with partners or investors.
2. Record your three decisions in project notes, so future sessions keep them.
3. Next step, as a separate request: a detailed MVP build plan (repository setup, tasks, tests), starting with the week-1 technical test.

---

## Sources
1. WhatsApp blog, Channels features: https://blog.whatsapp.com/new-feature-roundup-updates-to-group-chats-events-calls-channels-and-more · TechCrunch, Channel polls: https://techcrunch.com/2024/01/17/whatsapp-launches-voice-updates-and-polls-for-channels
2. Whapi.Cloud, unofficial Channel API ("Cloud API doesn't expose Channels"): https://whapi.cloud/how-to-automate-whatsapp-channels-api
3. Meta, WhatsApp pricing (Bangladesh standalone market; 1,000 free service messages; free entry window): https://developers.facebook.com/docs/whatsapp/pricing
4. Bangladesh rates from Oct 2026: https://www.calypso.so/whatsapp-api-pricing/bangladesh · https://help.manychat.com/hc/en-us/articles/14281380243740-WhatsApp-pricing-guide · https://www.ycloud.com/blog/whatsapp-api-message-pricing-update-effective-october-1-2026
5. TechCrunch, general-purpose AI chatbot ban: https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform
6. bKash Subscription Payment terms: https://www.bkash.com/page/subscription-payment-terms-conditions
7. Bangladesh payment fees (third-party): https://www.photonpay.com/hk/blog/article/payment-methods-in-Bangladesh
8. VAS revenue share: https://www.newagebd.net/article/42784/mobile-cos-vas-providers-to-share-revenue-at-4060-range · https://www.newagebd.net/article/132889/vas-providers-told-to-share-revenue-from-1st-year-of-registration
9. Gambling Prevention Act 2026: https://www.tbsnews.net/bangladesh/bangladesh-enacts-new-anti-online-gambling-law-1477991 · https://en.wikipedia.org/wiki/Gambling_in_Bangladesh · https://sigma.world/news/bangladesh-gambling-act-2026/
10. Mobile spend per user: https://online-d11.thedailystar.net/business/news/why-gp-profits-dropped-robi-posted-gain-2025-4193046 · https://www.mobileworldlive.com/asia-pacific/grameenphone-gains-despite-sim-sales-ban/
11. NapoleonCat, Messenger users in Bangladesh: https://stats.napoleoncat.com/social-media-users-in-bangladesh/
12. ChatDaddy, WhatsApp in Bangladesh (40M+ estimate): https://chatdaddy.tech/blog/whatsapp-marketing-bangladesh
13. Messenger message billing (third-party; verify): https://www.unipile.com/facebook-messenger-api-pricing/ · Meta policy: https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy
14. Zakat and digital giving: https://www.tbsnews.net/node/1389131 · https://www.thedailystar.net/supplements-0/news/digital-zakat-fulfilling-obligations-through-platforms-ramadan-3584811
15. Ramadan 2027 dates: https://blog.wego.com/ramadan-in-bangladesh/ · https://thefinancialexpress.com.bd/asia/uae-astronomers-say-ramadan-2027-expected-to-begin-on-february-8
16. HQ Trivia shutdown: https://techcrunch.com/2020/02/14/hq-trivia-shuts-down · https://www.cbsnews.com/news/hq-trivia-app-shuts-down-runs-out-of-money
17. Freerice: https://www.wfp.org/stories/freerice-youth-hub · https://en.wikipedia.org/wiki/Freerice
18. DataReportal: https://datareportal.com/reports/digital-2026-bangladesh · https://datareportal.com/reports/digital-2027-bangladesh
19. Toffee and Bongo prices: https://www.thedailystar.net/node/3059721 · https://unb.com.bd/news/tag/140742
20. Spotify prices in Bangladesh: https://www.nsave.com/bangladesh/spotify-premium · https://spotify.com/bd-en/premium
21. Proposed VAT relief for startups: https://www.dhakatribune.com/business/412346/budget-proposes-major-vat-relief-for-startups
22. Bangladeshi quiz apps: https://apps.apple.com/us/app/quizgiri/id1536870159 · https://apps.apple.com/ag/app/tukhor/id1626802655
23. BCS applicants: https://en.prothomalo.com/youth/employment/g1tsk6bi5u · https://thefinancialexpress.com.bd/home/47th-bcs-10644-jobseekers-clear-preliminary-test
24. Charity giving: https://www.tbsnews.net/node/320818 · Exchange rate (~৳123–124/USD, Nov 2026): https://www.exchange-rates.org/converter/usd-bdt
25. bKash × QuizMuiz "Helio Eid" campaign, May–Jun 2026 (search extract, unverified): https://www.bkash.com/index.php/en/campaign/quizmuiz-may26
