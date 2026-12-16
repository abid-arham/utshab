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
pnpm dev              # run the API with reload
```

`pnpm services:down` stops the services and keeps their data. To wipe it, run `docker compose down -v`. Ports can be changed in `.env`.

## Status

Phase P0 (repo foundation) is complete and tagged `v0.0.0`: scaffold (P0.1), lint and format (P0.2), tests (P0.3), CI (P0.4), local services (P0.5), config (P0.6), HTTP server (P0.7), database migrations (P0.8) and the stack ADR (P0.9).

Next is P1, the week-1 technical test: spikes that answer the open questions about Flows, message billing, Bangla rendering, the bKash checkout and latency. Their findings land in `docs/spikes/`, not their code.
