# Utshab (উৎসব)

[![CI](https://github.com/abid-arham/utshab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/abid-arham/utshab/actions/workflows/ci.yml)

A nightly Bangla quiz played inside WhatsApp, where the stars you earn help fund shared meals for real causes. It costs ৳150 a month (দিনে মাত্র ৫ টাকা) through a bKash subscription.

## Documents

- [Product plan](docs/utshab-plan.md): what we're building and why, with the Bangladesh sustainability analysis
- [Development plan](docs/development-plan.md): phases P0–P10 and the micro tasks, one branch each
- [How we work](CONTRIBUTING.md): branches, commits, pull requests, releases
- [German A1 app plan](docs/german-a1-app-plan.md) and the [comparison report](docs/comparison-report.md): the sister idea

## Getting started

You need Node 24 (see `.nvmrc`), pnpm 11 and Docker.

```bash
pnpm install          # also installs the pre-commit hook
cp .env.example .env  # local settings; never commit .env
pnpm services:up      # Postgres 17 on 127.0.0.1:5433, Redis 8 on 127.0.0.1:6380
pnpm db:migrate       # create or update the tables
pnpm dev              # run the API with reload
```

`pnpm services:down` stops the services and keeps their data. To wipe it, run `docker compose down -v`. Ports can be changed in `.env`.

## Adding questions

1. In Google Sheets, use File > Import to open [docs/questions-template.tsv](docs/questions-template.tsv), and add one question to each row.
2. Use File > Download > Tab-separated values (.tsv).
3. Run `pnpm -s questions:import <file.tsv>`. It saves the good rows and lists what is wrong with the others.

| Column                 | What to write                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `question`             | The question in Bangla, typed in Unicode (such as Avro), not Bijoy                                                                          |
| `option1` to `option4` | Four different answers of at most 20 characters each                                                                                        |
| `answer`               | The number of the right option, 1 to 4                                                                                                      |
| `topic`                | `general`, `bangladesh`, `cricket`, `islam`, `job_exam`, `literature` or `science`                                                          |
| `difficulty`           | 1 (easy), 2 or 3 (hard)                                                                                                                     |
| `source`               | A link to where you checked the answer                                                                                                      |
| `district`             | Optional: the English name of the district it is about, such as `bogura` or `coxs-bazar`                                                    |
| `status`               | `reviewed` once a second person has checked it; otherwise `draft` or empty. Questions about Islam stay drafts until a scholar approves them |

To fix a question, change its row and import the sheet again. Reviewed questions don't change, and a new wording counts as a new question.

## Planning quizzes

```bash
pnpm -s schedule                              # what is planned, and how many questions are left
pnpm -s schedule show 2027-02-12 2027-02-13   # one show for each date, 9 PM to midnight
pnpm -s schedule show 2027-02-09 --ramadan    # opens at 10:30 PM
pnpm -s schedule practice cricket             # a practice pack, open straight away
```

A show takes 10 reviewed questions and a practice pack takes 7 on one topic. Each question is used only once.

## Status

Phase P0 (repo foundation) is complete and tagged `v0.0.0`: scaffold (P0.1), lint and format (P0.2), tests (P0.3), CI (P0.4), local services (P0.5), config (P0.6), HTTP server (P0.7), database migrations (P0.8) and the stack ADR (P0.9).

Next is P1, the week-1 technical test: spikes that answer the open questions about Flows, message billing, Bangla rendering, the bKash checkout and latency. Their findings land in `docs/spikes/`, not their code.
