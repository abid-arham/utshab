# ADR-001: Stack is PERN (PostgreSQL, Express, React, Node) with TypeScript

- **Status:** accepted
- **Date:** 16 Dec 2026

## Context
- Utshab is a WhatsApp bot backed by an API that serves WhatsApp Flows, takes bKash payments and keeps three ledgers: stars, the donation pool and shared meals.
- Players never use a web app. Staff need an admin panel.
- The proposal was MERN with TypeScript for Express.

## Decision
- **Node.js 24 + TypeScript (strict)** throughout.
- **Express 5** for the API (`apps/api`). It's familiar and widely documented, with mature middleware. Express 5 also handles errors from async handlers.
- **React + Vite** for the staff admin panel (`apps/admin`, from P8).
- **PostgreSQL instead of MongoDB:**
  - Money and ledgers need multi-row transactions, foreign keys, and ledgers the database itself won't let anyone edit or delete (enforced by a trigger).
  - Shared meals must never overfill when players contribute at the same moment. In Postgres that's a row lock.
  - Monthly donation reports and district leaderboards are queries that join several tables.
- **Redis** for leaderboards, rate limits and the job queue (BullMQ).
- **Tooling:** Drizzle ORM and migrations, Vitest, pnpm workspaces.

## Consequences
- The schema changes through migrations, which are reviewed in PRs.
- The admin panel and the API are deployed separately.
- MongoDB's flexible documents aren't needed. Question options are a fixed shape: 4 choices.
