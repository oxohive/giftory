# WS-C — Known gap 8, commissions column types, storefront address tenant check

Lane M, **after WS-A is merged** (it flips a test WS-A only runs). Worktree `../giftory-wt/ws-c`, branch `m2/ws-c`. Plan tasks C3, C5, C6, C7. Read [README.md](README.md) first.

## Tasks

### C3 — Known gap 8 (decision G3: recommended yes, treated as approved for planning; **confirm with the coordinator before launch**)

Admin write routes accept a `dealerProfileId` from **another tenant**, and assignment accepts **unapproved** dealers. Affected: order assign/reassign (`dealer_orders`), commission rule create (`commissions`), payout and adjustment (`payouts`). It creates orphan rows but leaks no data (proven by the isolation spec, which records it as `test.fail()`).

- Add one shared helper (for example `resolveDealerForAdmin(em, scope, dealerProfileId, { requireApproved })`) that loads the dealer profile **scoped to the caller's tenant** and returns the same `404`-style error for "not in your tenant" and "does not exist" (no existence leak). Cross-module access goes through the `dealer_onboarding` module's public surface or an ID lookup consistent with `CLAUDE.md` (no cross-module ORM relations).
- Assignment additionally requires the dealer to be **approved**; reassign too.
- Keep the Milestone 1 behaviour: `Idempotency-Key` handling, balance guard, `pg_advisory_xact_lock` ordering. The new check goes **before** the idempotency record is written, so a rejected request does not burn a key.
- Flip the `test.fail()` in `__integration__/dealer-isolation-cross-tenant.spec.ts` to a normal assertion. WS-A will have run it and recorded the result; if you cannot run integration tests (disk), add unit tests with mocked EntityManagers for each route and flag the spec edit as "not executed" in the handoff.

### C6 — `commissions` money column types

Entity money columns are declared `integer` but the table is `numeric(18,0)`. Declare them as `numeric(18,0)` to match. **Do not accept any migration that downgrades them.** Verify with `yarn db:generate` against nothing: there is no live DB in the worktree; instead compare the entity declaration with the shipped migration SQL and show the migration snapshot would produce no diff. If generating needs a DB, run it against a throwaway local container, never Supabase, and **do not commit a generated migration unless it is a no-op you can explain**. If anything is unclear, stop and ask.

### C7 — Storefront address commands cannot check the tenant

The storefront system context has no tenant id, so address commands cannot verify it. `grep -rn "address" apps/mercato/src/modules` to find the command module. Make the commands derive scope from the resolved storefront scope (the same resolution used by catalog/cart reads) and fail closed when it is missing. Add tests. This is a security change: keep the diff small and explain every new branch in the handoff.

### C5 — Audit only, no code

List which other dealer-org data is probably stored unencrypted (dealer users' email/name, audit snapshots) and what each would need (an encryption-map row, a migration of existing rows). Write it to `tasks/milestone-2/handoff/C5-encryption-audit.md`. **Read-only: do not change encryption config.** C1 (the real GSTIN/PAN encryption) is a DB write and is wave 2.

## Owns

`apps/mercato/src/modules/{dealer_orders,commissions,payouts}/**`, the storefront address-command module, `dealer-isolation-cross-tenant.spec.ts`, `docs/dealer-marketplace-api.md` (mark gap 8 fixed; update the affected route descriptions), the C5 file, your handoff.
Not yours: `dealer_org_rbac` and `dealer_onboarding` (WS-E may touch `dealer_org_rbac`); if the helper needs a change there, report it.

## Validation

- `cd apps/mercato && yarn test --no-coverage` → at least 1,101 passed plus your new tests, 0 failed, 2 todo (or fewer todos if you resolved one).
- `yarn typecheck` → **no more than 146 errors**, none in files you touched.
- `yarn lint` → 0 errors.
- If route files, entities or discovery files changed, run `yarn generate` and say so.
- New tests prove: another tenant's dealer id is rejected on each of the four routes with the same response as a nonexistent id; an unapproved dealer cannot be assigned; a valid same-tenant approved dealer still works; a rejected request does not consume an idempotency key.
