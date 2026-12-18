# WS-A — Run the never-run integration suites

Lane M, **first** in the lane. Worktree `../giftory-wt/ws-a`, branch `m2/ws-a`. Plan tasks A2, A3, A4, A5. Read [README.md](README.md) first (ground rules apply).

## Why

Milestone 1 changed money, KYC and registration code and added a cross-tenant isolation spec, but Docker was off, so **no integration test has ever run on this code**. WS-B's registration change may break the existing journey spec's registration step. This workstream finds out, and fixes only the *test side*.

## Owns

`apps/mercato/src/modules/*/__integration__/**`, `apps/mercato/.ai/qa/**` (test fixes), the results table in `docs/testing.md`, your handoff. **Production code is not yours:** if a test fails because the product is wrong, write it up (route, request, response, expected) and move on.

## Steps

1. Worktree with the Lane M symlinks (`apps/mercato/node_modules`, `.mercato`). No `.env`; the harness does not need one.
2. **A5 first (5 minutes), the unit baseline:** `cd apps/mercato && yarn test --no-coverage` (expect 1,101 passed, 2 todo), `yarn typecheck` (expect 146 errors), `yarn lint` (expect 0 errors). Record. Any difference from baseline is itself a finding.
3. **A2, the dealer journey:** `cd apps/mercato && yarn test:integration:ephemeral --filter dealer_orders`. It starts a throwaway Postgres through Testcontainers, builds the app (about 1–2 min, writes build output into the symlinked `.mercato`/`.next`: expect about 1–2 GB, check `df -h /` before and after), runs the specs. Expect **22 passed**, where one deliberate `test.fail()` counts as a pass.
   - Expect a few **test-side** fixes on the first run (the registration step, WS-B changed it: the invite-link org must be an active root org that is not a dealer org, and bad ids return an identical `404 org_not_found`). Fix those in the spec, with the reason in the commit message.
4. **A3, the isolation spec:** `dealer-isolation-cross-tenant.spec.ts` (about 75 routes). Expect pass, with known gap 8 (admin routes accept another tenant's dealer) still recorded as a `test.fail()`. **Do not fix gap 8**; WS-C owns it. If it passes unexpectedly, report that.
5. **A4, Phase 1 regression:** follow [WS-E-migrations-isolation-e2e.md](../milestone-1/WS-E-migrations-isolation-e2e.md) for the steps. Its seeding needs an explicit **local** `DATABASE_URL` pointing at your own throwaway container. Never Supabase. Run it, record pass/fail per story, and note whether US-002 can move from In Progress to Done (do not edit the story; report).
6. Clean up: `docker ps -a` shows none of your containers; `df -h /` free space recorded in the handoff; the worktree's build output removed if it is not in `.gitignore`d symlinked paths.

## Validation (what "done" means)

- A5, A2, A3, A4 each have a recorded result with the exact command and the pass/fail counts.
- Any test-side fix is committed with its reason; no test was deleted or loosened to pass.
- Each product failure is listed with route, request, actual, expected, and a suggested owner (WS-C, WS-E, or "needs a new task").

## Handoff extras

Disk before/after, wall-clock per suite, and whether Docker image pulls were needed (network).
