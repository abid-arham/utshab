# How we work

## Branches (GitHub flow)

- **`main` is protected and always deployable.** Nobody pushes to it directly.
- **One micro task from [docs/development-plan.md](docs/development-plan.md) = one branch = one pull request.**
- **Branch name:** `<type>/p<phase>-<short-name>`, using the name in the plan, e.g. `feat/p3-webhook-signature`.

| Type    | Use for                                                      |
| ------- | ------------------------------------------------------------ |
| `feat`  | A user-facing or domain feature                              |
| `fix`   | A bug fix                                                    |
| `chore` | Tooling, CI, config, infrastructure                          |
| `test`  | Tests only (load, end-to-end)                                |
| `docs`  | Docs and ADRs                                                |
| `spike` | Experiments. Only the findings doc is merged, never the code |

**Starting a task:**

```bash
git switch main && git pull
git switch -c feat/p3-webhook-signature
```

## Checks

- **Before you push:** `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` and `pnpm build`. CI runs the same checks.
- **Tests:**
  - **Unit tests** sit next to the code as `*.test.ts`. Run them with `pnpm test`, or `pnpm test:coverage` for the report in `apps/api/coverage/`.
  - **Integration tests** are `*.int.test.ts`. They start real Postgres and Redis containers through the helpers in `apps/api/src/test/containers.ts`, so Docker must be running. Run them with `pnpm test:integration`.
- **Pre-commit hook:** `pnpm install` sets it up. It runs ESLint and Prettier on staged files, and the commit fails if either complains.
- **Fixing problems:** `pnpm lint:fix` and `pnpm format` fix most of them.
- **TypeScript** is pinned to `~6.0`, because typescript-eslint supports TypeScript below 6.1 only. Upgrade once it supports 7.

## Commits (Conventional Commits)

- **Format:** `type(scope): summary`, in the imperative and under 72 characters, e.g. `feat(whatsapp): verify X-Hub-Signature-256 on webhooks`.
- **Scope:** the module name, such as `whatsapp`, `flows`, `game`, `stars`, `billing`, `donations`, `leaderboard`, `admin` or `infra`.

## Pull requests

- **Title:** the same format as a commit message. **Body:** the task ID (e.g. P3.2), what changed, and how it was tested (see the template).
- **Before merging:**
  - CI is green: lint, typecheck, tests and build.
  - The task's "Done when" check is met.
  - New logic has tests.
- **Merge with squash,** then delete the branch.
- **Keep PRs small:** a few hundred lines of change at most. Split anything bigger.

## Releases

- When a phase is finished, tag `main` as `v0.<phase>.0` (the beta is `v1.0.0-beta`) and write a release note on GitHub.

## Rules that come from the product plan

- **Never send WhatsApp marketing messages from code** without an approved ticket. Each one costs about ৳9.
- **Stars have no cash value.** No code path may buy, transfer or cash out stars.
- **Donation wording:** a player's ৳5 is "added to a meal", never "a meal".
- **Never commit secrets.** Put new variables in `.env.example` with a dummy value.
