# Milestone 2 — agent execution guide

Read [PLAN.md](PLAN.md) for the full task list (IDs A1…G8). This file turns the Claude-doable part of it into **6 workstreams** that sub-agents can run, with file ownership, sequencing and ground rules. Launch prompts are in [AGENT-PROMPTS.md](AGENT-PROMPTS.md). **Nothing here has been launched yet.**

Baseline checked on `main` (`3a21917`) on 2026-12-18, so agents can tell "I broke it" from "it was already like this":

| Check | Baseline |
|---|---|
| `cd apps/mercato && yarn test --no-coverage` | 90 suites, 1,101 passed, 2 todo |
| `cd apps/mercato && yarn typecheck` | 146 errors (pre-existing). Must not go up |
| `cd apps/mercato && yarn lint` | 0 errors, 9 warnings |
| `cd apps/dealer-portal && npm test` | 300/300 |
| `cd packages/api-client && npm test` / `cd packages/ui && npm test` | 8/8 / 15/15 |
| `cd apps/mobile && npm test` / `npm run typecheck` / `npx expo-doctor` | 81/81 / 0 errors / 20/20 (updated 2026-12-18 after the SDK 58 upgrade; was 44/44 on SDK 51) |
| Integration (`yarn test:integration:ephemeral`) | **Never run on this code.** Docker works, `postgres` images and Playwright chromium are present |

## Workstreams

| WS | Name | Plan tasks | Lane | Wave |
|---|---|---|---|---|
| [WS-A](WS-A-verify.md) | Run the never-run integration suites | A2, A3, A4, A5 | M | 1 (first) |
| [WS-C](WS-C-security.md) | Close known gap 8, commissions column types, storefront address tenant check | C3, C5, C6, C7 | M | 1 (after A) |
| [WS-E](WS-E-invite-links.md) | Invite emails link to the dealer portal | B3 | M | 1 (after C) |
| [WS-B](WS-B-email-config-ip.md) | Email env config in Terraform + client-IP trust | B2, B5 | L | 1 |
| [WS-D](WS-D-ci-hygiene.md) | Lockfiles, more suites in CI, 401 message | D1, D2, D5 | L | 1 |
| [WS-F](WS-F-mobile.md) | Mobile: contrast audit, `apps/mobile/AGENTS.md` (the build fix and SDK 58 upgrade are already done) | F3, F4 | L | 1 |

**Wave 2** (not briefed yet; needs wave 1 merged and your decisions): E5 spec gaps, D6 typecheck errors, D8 docs refresh, B4 migrations on deploy (decision G4), C1 GSTIN/PAN encryption (needs C2 key backup, a DB write), C4 invite tokens (decision G2), E1–E4 acceptance runs. **Not agent work, stays with you:** A1, B1, B6, C2, D3, D4, D7, F1, F2, E4 and every G decision.

## Lanes, and why

The machine has **8.3 GB free on a 97%-full disk**. A full `apps/mercato` checkout costs about 4 GB (2.0 GB `node_modules` + 2.0 GB generated `.mercato`), so agents cannot each have their own. Instead:

- Every agent works in its **own git worktree** with `node_modules` (and for mercato, `.mercato`) **symlinked** from the main checkout. This was tried on 2026-12-18: dealer-portal 300/300, a mercato module's Jest run, and mobile 44/44 all pass from a symlinked worktree.
- **Lane M** (anything under `apps/mercato`) runs **one agent at a time**, in the order A → C → E, because they share the symlinked `.mercato` (generated code) and the Docker/Postgres/port resources.
- **Lane L** agents (B, D, F) do not touch `apps/mercato/src` or run `yarn generate`, so they run in parallel with each other and with whichever Lane M agent is active.

So at most **4 agents at once**: one Lane M + B + D + F.

## File ownership (exclusive: if you need a file owned by someone else, stop and put it in your handoff)

| Owner | Owns |
|---|---|
| WS-A | `apps/mercato/src/modules/*/__integration__/**`, `apps/mercato/.ai/qa/**` (test-side fixes only), `docs/testing.md` results table |
| WS-C | `apps/mercato/src/modules/{dealer_orders,commissions,payouts}/**` (production + tests), `dealer-isolation-cross-tenant.spec.ts` (flipping the `test.fail()`), the storefront address-command module, `docs/dealer-marketplace-api.md` known gaps |
| WS-E | `apps/mercato/src/modules/dealer_org_rbac/**`, a new app-level override under `apps/mercato/src/app/api/**` for the invite link |
| WS-B | `infra/ecs.tf`, `infra/ssm.tf`, `infra/variables.tf`, `apps/mercato/.env.example`, `apps/dealer-portal/src/app/api/**` (the BFF proxy), `tasks/phase-2-ui/DELIVERY.md` §3 |
| WS-D | `buildspec.yml`, `.gitignore`, lockfiles, `packages/api-client/**`, dealer-portal login form, `docs/testing.md` CI section |
| WS-F | `apps/mobile/**`, `spec/mobile/**`, one sentence in `CLAUDE.md` (the "no AGENTS.md yet" line) |

`docs/testing.md` has two owners for **different sections** (A: results table, D: CI section). Both edit only their section.

## Ground rules (every agent, no exceptions)

1. **Never write to the shared dev database.** `apps/mercato/.env` holds the Supabase `DATABASE_URL`. Worktrees get **no `.env`**, which is deliberate: any command that needs it fails instead of hitting Supabase. Do not copy it in. Never run `db:migrate`, `db:generate` (apply), seed or `auth sync-role-acls` against anything but a throwaway local container you start yourself and tear down.
2. **No infrastructure writes:** no `tofu apply/import/destroy`, no `aws`, no Vercel CLI. `tofu fmt`, `tofu validate` and `tofu plan` with no credentials are fine (they will not reach AWS).
3. **No `git push`, no merges to `main`.** `main` triggers a production deploy. Commit only to your own branch `m2/<ws>`, staging files **by path** (never `git add -A`; the symlinks and untracked artifacts must not be committed).
4. **Disk:** do not run `next build`/`yarn build` (only WS-A does, through the integration harness), do not install a full dependency tree, do not `docker system prune` or delete images (other projects on this machine use Docker). Remove any container you start.
5. **Follow the app `AGENTS.md`** (`apps/mercato/AGENTS.md`: ask before dependencies, DB targets, public contracts; run `yarn generate` after discovery-file changes, which only Lane M agents may do).
6. **Repo conventions** from `CLAUDE.md`: scope every query to `tenantId` + `organizationId` from the session; money in integer paise via `toMinor()`/`fromMinor()`; never log tenant ids or PII; bare local imports and the `@/modules/...` alias for cross-module imports; never edit shipped migrations or `node_modules`.
7. **Every behaviour change ships with a test.** If you change behaviour, API contract or schema, update the matching spec/doc as `CLAUDE.md` requires.
8. **Do not weaken** authentication, rate limiting, idempotency or audit logging.
9. **Do not loosen a test to make it pass.** If a test is wrong, say why in the handoff.
10. **Honest reporting:** a skipped check is reported as skipped; a failing test is reported with its output.

## Worktree recipe (run by the coordinator before launching, or by the agent as its first step)

```bash
cd /home/sheik-vm/personal/sample/giftory
git worktree add ../giftory-wt/<ws> -b m2/<ws> main      # <ws> = ws-a … ws-f
M=$PWD; W=$PWD/../giftory-wt/<ws>
ln -s $M/apps/mercato/node_modules   $W/apps/mercato/node_modules      # Lane M and anything running mercato tests
ln -s $M/apps/mercato/.mercato       $W/apps/mercato/.mercato
ln -s $M/apps/dealer-portal/node_modules $W/apps/dealer-portal/node_modules
ln -s $M/packages/ui/node_modules    $W/packages/ui/node_modules
ln -s $M/apps/mobile/node_modules    $W/apps/mobile/node_modules
```

Only link what the workstream needs. Tear down with `git worktree remove --force ../giftory-wt/<ws>`.

## Merge procedure (coordinator)

Same as Milestone 1: an integration branch `milestone-2` from `main`; for each finished workstream, review the diff, re-run its validation commands in the merged branch, merge, log in `PROGRESS.md`. **`buildspec.yml`, `infra/*` and anything under money/KYC paths get a human-eyes diff review before merging.** Nothing is pushed or merged to `main` without your explicit go-ahead.

The mobile `styled-components` build fix described in earlier drafts is obsolete: the app was upgraded to Expo SDK 58 on 2026-12-18 and `react-native-animated-nav-tab-bar` (the only user of `styled-components`) was replaced by our own `FloatingTabBar`. See `apps/mobile/README.md` and `spec/mobile/IMPLEMENTATION-NOTES.md`.

## Handoff

Each agent writes `tasks/milestone-2/handoff/WS-<x>.md` in its worktree and commits it, using the format in [AGENT-PROMPTS.md](AGENT-PROMPTS.md#handoff-format).
