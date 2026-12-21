# Utshab: development plan (phases and micro tasks)

*16 Dec 2026. Built from [utshab-plan.md](utshab-plan.md) §4 (build), §4.5 (MVP scope) and §5 (roadmap). Workflow rules are in [CONTRIBUTING.md](../CONTRIBUTING.md).*

## Channel: our website (decided 21 Dec 2026, [ADR-003](adr/0003-website-first.md))
- **Players use our website, not WhatsApp or Messenger.** Meta won't let a bot serve the public until the business is verified and the app is reviewed. The Messenger bot (P3 and P4) works but is on hold.
- **Players also get questions about their own district,** drafted by computer from local news and facts and approved by a person ([trial](spikes/local-questions.md)).
- **Next up is phase W.** It reuses the game engine, stars, league and question import as they are.
- **This plan wins where [utshab-plan.md](utshab-plan.md) still says WhatsApp.** Its message costs and pricing maths assume WhatsApp Flows and have not been redone.
- **Task IDs are unchanged.** Dropped tasks leave gaps in the numbering.

## How to read this
- **One micro task = one branch = one pull request.** Each is small enough to review in one sitting, from a few hours up to 1.5 days.
- **Branch names** come from the type, phase and task, e.g. `feat/p3-webhook-signature`. The types are `feat`, `fix`, `chore`, `test`, `docs` and `spike`.
- **Depends on:** a task starts only after the tasks it lists have merged.
- **Done when:** the acceptance test for the pull request. Every PR must also pass CI: lint, typecheck, tests and build.
- **Phase release:** when a phase is finished, `main` is tagged (`v0.<phase>.0`) and a short release note is written.

## Stack: PERN, with TypeScript (decided 16 Dec 2026, [ADR-001](adr/0001-stack.md))
- **Language and server:** Node.js 24 and TypeScript (strict), on **Express 5**.
- **Admin panel:** **React** with Vite and TypeScript, in `apps/admin`. It's for staff only: players get plain HTML pages from `apps/api`.
- **Repo layout:** a pnpm workspace, with `apps/api` (Express) and `apps/admin` (React, added in P8).
- **Data:** PostgreSQL through Drizzle ORM and its migrations, and Redis for leaderboards and rate limits.
- **Tooling:**
  - Vitest for tests, and Testcontainers to run Postgres and Redis in integration tests;
  - pnpm for packages;
  - ESLint and Prettier;
  - Docker Compose for local Postgres and Redis.
- **Hosting:** Singapore region, decided in P9.
- **External services:**
  - Google sign-in;
  - bKash Subscription Payment;
  - Google Sheets for the question import in the MVP.

## Phase overview
| Phase | Goal | Roadmap window | Tag |
|---|---|---|---|
| P0 | Repo foundation and CI | 16–20 Dec | v0.0.0 |
| P1 | Week-1 technical test (spikes) | 16 Dec – 3 Jan | — (findings in docs/) |
| P2 | Core domain: data model, stars, questions, game engine | 4–12 Jan | v0.2.0 |
| W | **Website: quiz, league, local questions, sign-in, reminders** | Next | v0.3.0 |
| P3 | Messenger messaging and onboarding (built, on hold) | 6–14 Jan | — |
| P4 | Quiz in chat: nightly show and practice packs (built, on hold) | 12–22 Jan | — |
| P5 | bKash subscription and the trial limit | 15–27 Jan | v0.5.0 |
| P6 | Donations and shared meals | 20–29 Jan | v0.6.0 |
| P7 | Leaderboards and district league | 22–30 Jan | v0.7.0 |
| P8 | Admin, content import, analytics | 20–31 Jan | v0.8.0 |
| P9 | Beta hardening and deploy | 27 Jan – 7 Feb | **v1.0.0-beta** |
| P10 | v1.1 (Boishakh): challenges, teams, Friday quiz, new formats | Mar – 13 Apr | v1.1.0 |

Phases P3–P8 overlap in the roadmap. On your own, work through them in the order of the "Depends on" column.

---

## P0: repo foundation
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P0.1 | `chore/p0-scaffold` | pnpm workspace + TypeScript strict, `apps/api/src/` layout (modules: `whatsapp`, `flows`, `game`, `stars`, `billing`, `donations`, `leaderboard`, `admin`), npm scripts | — | `pnpm build` and `pnpm start` print a version |
| P0.2 | `chore/p0-lint-format` | ESLint and Prettier, `.editorconfig`, lint-staged pre-commit hook | P0.1 | `pnpm lint` passes; a badly formatted file fails the hook |
| P0.3 | `chore/p0-test-setup` | Vitest with coverage, a sample unit test, a Testcontainers helper | P0.1 | `pnpm test` runs; coverage report generated |
| P0.4 | `chore/p0-ci` | GitHub Actions: install → lint → typecheck → test → build, on PRs and `main` | P0.2, P0.3 | Green check required to merge |
| P0.5 | `chore/p0-docker-compose` | Postgres 17 + Redis in `docker-compose.yml`, `.env.example` | P0.1 | `docker compose up` starts both, with healthchecks passing |
| P0.6 | `feat/p0-config` | Env loader with schema validation (zod); the app refuses to start on a missing secret | P0.1 | Unit tests for valid and invalid env |
| P0.7 | `feat/p0-http-server` | Express 5 server (helmet, JSON body limit, raw-body capture for webhook signatures, central error handler), `/health` and `/ready` (checks DB and Redis), structured logging (pino) with request IDs | P0.5, P0.6 | Integration test hits both endpoints |
| P0.8 | `feat/p0-db-migrations` | Drizzle setup, migration runner, an empty first migration | P0.5 | `pnpm db:migrate` is repeatable on an empty and on a migrated DB |
| P0.9 | `docs/p0-adr-stack` | ADR-001 records the stack choice; ADR template | — | `docs/adr/0001-stack.md` merged |

## P1: week-1 technical test (product plan §4.4)
Spike branches hold throwaway code. They merge only their findings, as `docs/spikes/<name>.md`.

| ID | Branch | Question to answer | Done when |
|---|---|---|---|
| P1.1 | `chore/p1-meta-setup` | Meta Business verification started, test number, app and webhook URL (tunnel) | Test number receives a message, and the webhook logs it |
| P1.2 | `spike/p1-flow-loop` | (a) Can one data-exchange Flow serve 10 questions by returning the same screen with new data, plus "play again"? | **Answered:** yes in the preview, but Meta blocks sending it ([finding](spikes/p1-flow-loop.md)) |
| P1.4 | `spike/p1-bangla-render` | (c) Do Bangla text and images render well on low-end Android? | Screenshots from 3 phones, issues listed |
| P1.5 | `spike/p1-bkash-webview` | (d) Does the bKash subscription checkout work in a phone browser and in Facebook's in-app browser? | Sandbox agreement created from both |
| P1.6 | `spike/p1-latency` | (e) Does each question arrive in under 1.5 s on Bangladesh networks, with the bot on a hosted server? | p50/p95 per question on mobile data |
| P1.7 | `docs/p1-go-no-go` | Which channel do we build for, and how do we sell subscriptions without selling in chat? | **Answered:** first Messenger ([ADR-002](adr/0002-messenger-first.md)), now our website ([ADR-003](adr/0003-website-first.md)) |
| P1.8 | `spike/p1-messenger` | Can the quiz and the free trial run in Messenger? | **Answered:** yes, on a real phone ([finding](spikes/p1-messenger.md)) |

## P2: core domain
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P2.1 | `feat/p2-schema-players` | `players` table (Messenger player ID, which is specific to our Page, display name, district, created, consent flags) and `districts` seed (64) | P0.8 | Migration + repository tests |
| P2.2 | `feat/p2-schema-questions` | `questions` (Bangla text, 4 options, answer, topic, difficulty, district, source URL, review status), `question_sets` | P0.8 | Migration + tests |
| P2.3 | `feat/p2-schema-games` | `games` (show/practice, scheduled window), `plays`, `answers` with server timestamps | P2.1, P2.2 | Migration + tests |
| P2.4 | `feat/p2-star-ledger` | Append-only `star_ledger` (amount, reason, ref); balance is a sum; no update/delete (DB trigger) | P2.1 | Tests: balance correct; an update or delete is rejected |
| P2.5 | `feat/p2-scoring` | Pure scoring function: 10 ⭐ per correct answer + up to 5 ⭐ speed bonus from server-measured time | — | Table-driven unit tests |
| P2.6 | `feat/p2-game-engine` | Start play → serve next question → record answer → finish; shuffled options per player; one play per show | P2.3, P2.5 | Integration tests for the whole play, replays and timeouts |
| P2.7 | `feat/p2-scheduler` | Nightly show opens 9 PM and closes at midnight Asia/Dhaka (Ramadan profile 10:30 PM); practice-pack fair use (4 a day) | P2.6 | Tests with a fake clock |
| P2.8 | `feat/p2-welcome-bonus` | 300 ⭐ on first join, exactly once | P2.4 | Repeat-join test |

## W: website
Do these in order. W1–W3 make it playable, and W4 is needed before strangers compete for ranks.

| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| W1 | `feat/w1-web-player` | Bangla pages served by `apps/api`: privacy notice → pick division, then district → 300 ⭐ → home page. A secure, HTTP-only cookie remembers the player, and `players` no longer requires a Messenger ID. Messenger settings become optional | P2.8, P9.2 | Integration test joins twice with one cookie and gets one player; a form posted from another site is refused |
| W2 | `feat/w2-web-quiz` | Play the nightly show and practice packs: question → right or wrong → next → result. Reload, back button and double taps never score twice. No 5-game limit | W1, P2.6 | Integration test plays 10 questions, including a reload and a repeated answer; played on a real phone |
| W3 | `feat/w3-web-league` | Stars, rank and district league pages; delete my data | W1, P7.3 | Tests for each page, and for a player who deletes their data |
| W4 | `feat/w4-google-sign-in` | Google sign-in, with a one-time link that moves the player from an in-app browser to Chrome. The league and ranks count only nightly-show stars from signed-in players | W3 | Tests for a used, expired and wrong link, for signing in to an existing account, and for the ranking rule |
| W5 | `feat/w5-local-packs` | Local packs: `schedule local <district>` publishes 7 reviewed questions about that district for 7 days, shown only to its players. General shows and packs no longer pick local questions | W2, P8.2 | Tests: a player in another district doesn't see it, and it closes on time |
| W6 | `docs/w6-local-questions` | Draft questions for the first districts from news and lasting facts, following the banned subjects in ADR-003, and save them as a sheet for a person to check. Done by hand in Claude Code, so it needs no API key. Automate it only when this becomes too slow | W5 | One approved pack each for two districts |
| W7 | `feat/w7-reminders` | "Remind me" button: a browser notification when the show opens; one tap turns it off | W2, P9.5 | Received on a real Android phone; expired subscriptions are removed |

## P3: Messenger messaging and onboarding (on hold)
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P3.1 | `feat/p3-webhook-verify` | GET verification challenge | P0.7 | Test with Meta's challenge format |
| P3.2 | `feat/p3-webhook-signature` | Check `X-Hub-Signature-256` on raw body; reject on mismatch | P3.1 | Tests for valid, tampered and missing signatures |
| P3.3 | `feat/p3-inbound-queue` | Acknowledge with 200 fast, then process through a job queue (BullMQ on Redis); ignore duplicate message IDs | P3.2 | Duplicate webhook processed once |
| P3.4 | `feat/p3-outbound-client` | Messenger Send API client: text and quick replies (13 at most); retries with backoff | P0.6 | Contract tests against a recorded mock |
| P3.6 | `feat/p3-onboarding` | "খেলব" → welcome → pick division, then district (quick replies) → 300 ⭐ → game menu | P2.1, P2.8, P3.4 | End-to-end test with a mocked Meta API |
| P3.7 | `feat/p3-commands` | Keywords: মেনু, স্টার, সাহায্য (menu, stars, help); unknown text → menu, so every message gets a reply within 30 s | P3.6 | Tests for each keyword and for unknown text |
| P3.8 | `feat/p3-24h-window` | Track each player's 24-hour reply window and block free-form sends outside it. Build this with the first message the bot sends unprompted: until then it only replies, and Meta itself refuses late replies | P3.3 | Test: a send outside the window is refused |

## P4: quiz in chat (on hold)
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P4.3 | `feat/p4-show` | Nightly show in chat: question N → answer → right or wrong plus the next question → result; server timing; old buttons repeat the current question | P1.7, P2.6, P3.4 | Integration test plays 10 questions, including an old button and typed text |
| P4.4 | `feat/p4-practice` | 7-question practice packs by theme | P4.3 | Same test, plus the fair-use limit |
| P4.5 | `feat/p4-result` | Result message: score, ⭐ earned, district rank, progress to the next ৳5, "play again" | P4.3, P6.3 | Snapshot test of the message |

## P5: trial limit and bKash subscription
The website may state the price. The chat still never mentions payment.

| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P5.1 | `feat/p5-schema-subscriptions` | `subscriptions` and `payments` tables, with states: trial, active, past_due, cancelled, expired. Subscribers skip the trial limit (`trialOver`). Decide whether someone who deletes their data and comes back gets a new free trial: since P9.2 they do | P2.1, P5.2 | Migration + state-machine tests |
| P5.2 | `feat/p5-trial-gate` | 5 free games, then no more games. Built for the chat. On the website it is switched on only when P5.5 is live, and then leads to the subscribe page | P2.6 | Game 6 is blocked for non-subscribers; the copy test finds no mention of payment |
| P5.3 | `feat/p5-bkash-client` | bKash token grant/refresh and subscription APIs (sandbox) | P0.6, P1.5, W2 | Contract tests with recorded sandbox responses |
| P5.4 | `feat/p5-subscribe-page` | Subscribe page: sign in → price and consent (Bangla, auto-renew terms) → bKash agreement | W4, P5.3 | Manual sandbox test + a test that signing in is required |
| P5.5 | `feat/p5-bkash-callbacks` | Callbacks and webhooks: activate, renew, fail; check status with the API, never trust the callback alone | P5.4 | Tests for success, failure, a replayed callback and an amount mismatch |
| P5.6 | `feat/p5-cancel` | Cancel on the website → cancel the agreement → access until the end of the paid period → confirmation on the page. Deleting your data must cancel the subscription too | P5.4, P5.5 | End-to-end test |
| P5.7 | `feat/p5-payment-failure` | past_due grace period after a failed renewal, then back to the trial limit | P5.5 | Test: access ends after the grace period |
| P5.8 | `feat/p5-one-time-fallback` | ৳150 one-time checkout for a 30-day pass, behind a feature flag | P5.3 | Works with the flag on; hidden with it off |

## P6: donations and shared meals
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P6.1 | `feat/p6-schema-causes` | `causes` (partner, meal cost in ৳ set by the partner, season, active) and `meals` (cause, target ৳, filled ৳, served_at) | P0.8 | Migration + tests |
| P6.2 | `feat/p6-donation-pool` | Monthly pool = 10% of revenue confirmed by bKash; `pool_ledger` that is only ever added to | P5.5 | The pool always equals 10% of confirmed payments (test) |
| P6.3 | `feat/p6-milestones` | Every 1,000 ⭐ → ৳5 contribution to the open meal of the player's chosen cause; the contribution is recorded against the player | P2.4, P6.1, P6.2 | Ledger tests; can't exceed the pool |
| P6.4 | `feat/p6-meal-fill` | Meal fills → marked served → the next meal opens; any overflow carries to the next meal | P6.3 | Concurrency test: simultaneous contributions never overfill |
| P6.5 | `feat/p6-choose-cause` | Player picks a cause; defaults to the seasonal cause | P6.1, W1 | End-to-end test |
| P6.6 | `feat/p6-month-close` | Month-end: unused pool → community meals; report data (৳ in, meals served, by cause) | P6.4 | Totals match the pool ledger |
| P6.7 | `feat/p6-impact-text` | Text impact message: "আপনি N বেলার খাবারে অংশ নিয়েছেন" (you helped with N meals); never claims a whole meal for one player | P6.4 | Copy test for the wording rule |

## P7: leaderboards and district league
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P7.1 | `feat/p7-redis-boards` | **Postponed.** Boards in Redis sorted sets. P7.2 reads Postgres directly: about 0.25 s for a week with 250,000 star entries. Add a cache when that is too slow | P2.6 | Rebuild test |
| P7.2 | `feat/p7-district-league` | District standings for the week, Saturday to Friday: the total of each district's 10 best players, so larger districts don't dominate. Shown in chat; stars earned during a show appear after it closes | P2.4, P3.7 | Tests for the formula |
| P7.3 | `feat/p7-rank-lookup` | Player's rank this week, in the country and in their district, on the result and ⭐ screens; hidden until the show closes. Saturday shows last week's final ranks and league | P7.2 | Test: no rank shown before midnight |
| P7.4 | `feat/p7-channel-export` | Morning post text for the Channel, to copy and paste by hand: `pnpm -s channel:post` prints the top 10 districts, and the winner on Saturdays. Top 10 players: add once we ask for a display name and consent to show it | P7.2 | Snapshot test |

## P8: admin, content and analytics
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P8.0 | `chore/p8-admin-scaffold` | `apps/admin`: React + Vite + TypeScript, router, API client, CI job | P0.4 | `pnpm --filter admin build` passes in CI |
| P8.1 | `feat/p8-admin-auth` | Admin login (email + TOTP), roles: admin, editor | P0.7, P8.0 | Auth tests |
| P8.2 | `feat/p8-sheets-import` | Import questions from a Google Sheet saved as TSV (`pnpm -s questions:import`); convert Bangla to Unicode NFC; validate fields, the source link and the 20-character limit on options; check for duplicates | P2.2 | Bad rows reported, good rows imported |
| P8.3 | `feat/p8-question-review` | Review queue: draft → reviewed, then scheduled by adding it to a question set; religious questions need a scholar's approval | P8.1, P8.2 | State tests |
| P8.4 | `feat/p8-show-scheduler-ui` | Pick 10 questions per night, with a warning when the 4-week buffer runs low. Until then, `pnpm -s schedule` picks them and shows how many are left | P8.3, P2.7 | Manual QA + tests |
| P8.5 | `feat/p8-report-question` | "এই প্রশ্নে ভুল আছে" ("this question has a mistake") from the result screen → admin queue | W2, P8.3 | End-to-end test |
| P8.6 | `feat/p8-causes-admin` | Manage causes, meal cost, the pool view, mark meals delivered with a receipt upload | P6.1, P8.1 | Manual QA |
| P8.7 | `feat/p8-analytics-events` | `events` table: join, game_start/finish, trial_end, subscribe, cancel, milestone | P2.6, P5.5 | Events emitted in tests |
| P8.8 | `chore/p8-metabase` | Metabase in Compose, with dashboards for trial completion, trial→paid, D7/D30, churn | P8.7 | Dashboards show seed data |

## P9: beta hardening and deploy
| ID | Branch | Task | Depends on | Done when |
|---|---|---|---|---|
| P9.1 | `feat/p9-anti-cheat` | Flag impossible answer times and unusual scores; rate-limit by player and by address, including new players | W2 | Tests with synthetic cheaters |
| P9.2 | `feat/p9-privacy` | Bangla privacy notice, "মুছে দিন" ("delete") command → anonymise the player, keep the ledgers | P3.7 | Deletion test |
| P9.3 | `chore/p9-observability` | Error tracking, uptime check, alerts on webhook failures and payment failures | P0.7 | A test alert fires |
| P9.4 | `test/p9-load` | k6 load test: 2,000 players in the 9 PM peak | W2 | p95 under 1.5 s, recorded in docs |
| P9.5 | `chore/p9-deploy` | Singapore hosting, managed Postgres and Redis, backups, a CD pipeline from tags | P0.4 | Staging and production deploy from a tag |
| P9.6 | `chore/p9-secrets` | Secrets in the host's secret store; rotation of the Google and bKash keys written up | P9.5 | Runbook merged |
| P9.7 | `test/p9-e2e-beta` | Scripted full journey on staging: join → 5 games → subscribe (sandbox) → milestone → cancel | All of W, P5 and P6 | Passes twice in a row |
| P9.8 | `docs/p9-runbook` | On-call runbook: website outage, bKash outage, a wrong question, a donation dispute | P9.7 | Merged; tag **v1.0.0-beta** |
| P9.9 | `chore/p9-app-review` | **On hold with the Messenger bot.** Create the Utshab Page, finish business verification, and get Meta App Review for `pages_messaging` | P4.3, P9.2, P9.5 | Someone with no role on the app can play |

## P10: v1.1, Boishakh (product plan §4.5)
Write these up in detail after the Ramadan data comes in.
- `feat/p10-friend-challenge`
- `feat/p10-teams`
- `feat/p10-friday-grand-quiz`
- `feat/p10-picture-round`
- `feat/p10-emoji-puzzle`
- `feat/p10-word-scramble`
- `feat/p10-impact-card-image`
- `feat/p10-sponsor-matching`

## Critical path to the beta
1. P0.1 → P0.8
2. P1.7 (the go/no-go decision)
3. P2.6
4. W1 → W4
5. P9.5 (hosting: enough for a free launch)
6. P5.5
7. P6.4
8. P9.7

bKash onboarding (in the product plan's set-up phase) runs outside the code. It is the slowest step and blocks P5.3–P5.5 from going live. The free version can launch without it. Meta business verification is needed only if we bring the Messenger bot back.
