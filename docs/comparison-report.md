# Utshab vs German A1 app: comparison report

*Prepared 16 Dec 2026. The full plans are in [utshab-plan.md](utshab-plan.md) and [german-a1-app-plan.md](german-a1-app-plan.md). Source tags: **[U#]** is source # in utshab-plan.md, and **[G#]** is source G# in german-a1-app-plan.md. "Gates G0–G3" are Utshab's success gates, not sources.*

**Labels:**
- **Sourced:** the number has a source tag.
- **Calc:** my arithmetic on sourced numbers.
- **Proposal:** my design choice or judgement.
- **Not found:** researched, with no source found.

All money uses **৳124.46 per USD** [G37]. The Utshab plan was costed at ৳123, so its figures here differ slightly (by under ৳0.2 per subscriber).

## Summary
- **The two apps share most of their machinery:**
  - a ৳150-a-month bKash subscription;
  - a WhatsApp business number;
  - stars with no cash value;
  - a donation pool of 10% of revenue.

  One core build can serve both.
- **They make the same amount per paying user,** about ৳96–99 a month after VAT, payment fees, WhatsApp fees and the donation (Calc). Their markets differ:
  - **Utshab** sells something people *want*: a nightly ritual, district pride and charity. Its market is large, but each subscriber has to be kept by habit.
  - **German A1** sells something some people *need*: an exam step on the way to Germany. The reason to pay is clearer, but the group with a legal need is small, about 654–760 spouse visas a year [G12][G13]. Each learner also uses human mentor time.
- **Proposal:**
  - Build the shared core once.
  - Launch Utshab first **only if** bKash subscription onboarding and Meta verification are done by about **3 Jan 2027**, which keeps the Ramadan launch possible.
  - Otherwise, start with the German A1 beta, which has no calendar deadline.

## 1. What they share
| Part | Shared? | Note |
|---|---|---|
| WhatsApp Cloud API number, Meta Business verification | Yes | One verification. Two numbers are possible on one business account |
| bKash Subscription Payment, ৳150 a month, auto-renew [U6][G38] | Yes | One merchant integration, and the same fallback to one-time checkout |
| Stars ledger (no cash value; can't be bought, transferred or cashed out) | Yes | Same gambling-law safeguard |
| 10% donation pool, separate account, monthly public report | Yes | Same mechanics (utshab-plan.md §3.4–3.5) |
| Free WhatsApp Channel for reminders instead of paid marketing messages | Yes | A marketing message costs about ৳9.11 (Calc from $0.0732 [G24]) |
| Legal opinion under the Gambling Prevention Act 2026 [U9][G39] | Yes | One opinion can cover both |
| How the user plays | **No** | Utshab: WhatsApp Flows (in-chat screens). German A1: one link a day to a lesson page in the phone's browser. Flows can't play audio [G28]. |
| Content | **No** | Quiz questions vs a graded A1 course with audio |
| People | **No** | Quiz editors vs a German content expert and mentors |

## 2. Money per paying user per month
| Line (৳) | Utshab | German A1 | Basis |
|---|---|---|---|
| Price | 150.0 | 150.0 | Your decision |
| VAT (15%, included in the price) | −19.6 | −19.6 | Calc: 150 × 15/115. Could be 0 if the proposed startup exemption applies [G41] |
| bKash fee (about 2%) | −3.0 | −3.0 | Third-party figure [G40] |
| WhatsApp messages | −16.6 (about 36 a month) | −13.8 (30 a month) | Calc: messages × $0.0037 × 124.46 [G24] |
| Donation pool (10%) | −15.0 | −15.0 | Your decision |
| **Left over** | **95.9** | **98.6** | Calc |
| Variable cost not yet counted | — | Mentor time | Local mentor pay: **not found**. Global Preply rates of $30–39 an hour [G35] would buy only seconds per learner. |

**Break-even before advertising** (fixed costs ÷ amount left over, Calc)

| | Utshab | German A1 |
|---|---|---|
| Fixed costs per month | ৳2.2–3.0 lakh: full team, servers and legal (utshab-plan.md §6.5) | ৳1.0–1.5 lakh: developer, Bangla writer and community manager only [G34] |
| Paying users needed | **about 2,300–3,100** | **about 1,000–1,500** |
| Same, after adding Utshab's ৳40k for servers and legal to German (Proposal placeholder) | — | **about 1,400–1,900** |

- **These are not like for like.**
  - German A1's costs still leave out the German content expert and mentor pay (both not found).
  - Utshab's costs are fuller estimates.
  - Expect German's true break-even to sit above the range shown.
- **German's legal-need group alone can't break even.** If all 654–760 spouses a year paid at once, revenue would be about ৳0.98–1.14 lakh a month (Calc). That is under the cost range above, so German A1 depends on people planning a move to Germany. **How many of them would pay is not found.**

## 3. Market and how long users stay
| | Utshab | German A1 |
|---|---|---|
| Why people pay | Want: fun, district pride, charity | Need: a visa or exam goal |
| Reachable market | About 2–4M (Proposal estimate, utshab-plan.md §6.1) | 654–760 spouse visas a year need A1 [G8][G12][G13]; Opportunity Card, students and workers are a wider but unmeasured group |
| How long a subscriber stays | Open-ended, as long as the habit holds | About 6–15 months to A1 at 20 min a day (Calc from 60–150 hours [G1]), then it ends |
| Typical churn | Monthly plans in India and Southeast Asia keep a median 6–14% of subscribers after 12 months [G32] | Same benchmark. A fixed exam goal should help, but that's not measured |
| Content | About 1,000 new questions every month, without end | About 650 words [G5], skill tasks and mock tests: built once, then maintained |
| Labour that grows with users | Small (editors, moderation) | Mentors, for each learner |
| Calendar | Ramadan, from about 8 Feb 2027, which leaves a 4-week build window | None, though the Goethe adult A1 exam had no listed dates [G1] |

## 4. How each stands out in Bangladesh
### Utshab
- **What it's up against:**
  - **QuizMuiz**, a bKash campaign: a "weekly subscription fee of BDT 35", roughly ৳152 a month (Calc). Seen only in search text [U25]. So ৳150 for a quiz has a local precedent.
  - **Nagorik's apps** (QuizGiri, Jeeto, Tukhor, Shera, Quizee):
    - free with ads, and built on prizes and coins;
    - 100K+ downloads or fewer each on Google Play;
    - none updated after 8 Apr 2026, before the gambling law took effect [U22].
  - **Free newspaper and TV Ramadan quizzes.**
- **Where it stands out:**
  - no download;
  - a nightly show everyone plays at the same time;
  - the 64-district league;
  - donations with receipts.

  None of the local competitors combines these.
- **Weak spot:** prize quizzes are the local norm, and a paid quiz with stars sits nearest the gambling law's "money or anything of value" wording [G39]. A skill exemption isn't addressed. The legal opinion matters more here than for German A1.

### German A1
- **What it's up against:**
  - **Classroom A1 courses**, ৳8,000–39,000 [G19–G21].
  - **Free Duolingo**, which says Bengali speakers can learn German since Apr 2025 (search text only [G17]).
  - **Free Bangla A1 courses on YouTube.**
  - **DW's free course**, taught in English and German [G18].
- **Where it stands out:**
  - Nothing found teaches German in Bangla inside a chat app [G22].
  - Practice is shaped like Goethe A1's four parts [G1].
  - Mentors give feedback on speaking.
  - At ৳150 a month, a year costs ৳1,800, about a fifth of the cheapest course found (Calc).
- **Weak spots:**
  - Free Duolingo for casual learners.
  - Classrooms give learners more confidence before the exam.
  - The adult A1 exam had no listed dates [G1].

## 5. Recommendation (Proposal)
1. **Build the shared core first, in 2–3 weeks:**
   - WhatsApp number and verification;
   - bKash subscription with the one-time fallback;
   - the stars ledger;
   - the donation pool and its report.

   Both apps need these, and bKash onboarding is the slowest step.
2. **Then choose the order by date:**
   - **If bKash and Meta are ready by about 3 Jan 2027:** launch Utshab for the Ramadan League, which has a fixed date and a larger market. Run German A1's content production alongside (words, audio, skill tasks) and start its beta after Ramadan.
   - **If not:** start German A1's closed beta first, since it has no calendar deadline, and move Utshab's launch to Pohela Boishakh (14 Apr 2027), as its plan already allows.
3. **Gates that decide whether each continues:**
   - **Utshab:** gates G0–G3 (utshab-plan.md §8). The key target is 5% of trial players subscribing, and 3% at minimum.
   - **German A1:** §1.11, measured against trial-to-paid (median 15.2%) and first renewal (median 46%) for India and Southeast Asia [G32].

   Drop the one that misses its gates, and keep the shared core.

## 6. Still to check before committing money
1. **Legal opinion** on stars and paid quizzes under the Gambling Prevention Act 2026. Covers both apps, Utshab most of all.
2. **Mentor pay in Bangladesh** (not found). It decides whether German A1's ৳98.6 per learner still leaves anything.
3. **Goethe adult A1 exam dates in Dhaka** (none listed on 16 Dec 2026 [G1]).
4. **Startup VAT exemption** [G41]. If it applies, each app keeps about ৳19.6 more per subscriber.
5. **Duolingo's Bengali–German course:** try it and see how good it is.
6. **QuizMuiz's current price and status** (seen only in search text).
