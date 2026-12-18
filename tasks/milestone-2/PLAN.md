# Milestone 2 — Make Phase 2 work in the deployed dev environment

Written 2026-12-18, against `main` at `3a21917` (PR #3, Milestone 1 hardening, merged 2026-11-26).

**Goal:** a real dealer can register through an invite link, get approved by an admin, receive an order, and see earnings, on the deployed dev environment, with the remaining security and data gaps closed. Phase 3 does not start until tracks A–C are done.

**Sources:** [tasks/milestone-1/PROGRESS.md](../milestone-1/PROGRESS.md), [docs/phase-2-status.md](../../docs/phase-2-status.md), [docs/dealer-marketplace-api.md § Known gaps](../../docs/dealer-marketplace-api.md#known-gaps), [tasks/phase-2-ui/DELIVERY.md](../phase-2-ui/DELIVERY.md), [spec/mobile/IMPLEMENTATION-NOTES.md](../../spec/mobile/IMPLEMENTATION-NOTES.md).

**Agent execution:** the Claude-doable tasks are organized into six workstreams with file ownership, lanes, ground rules and launch prompts in [README.md](README.md) and [AGENT-PROMPTS.md](AGENT-PROMPTS.md). Nothing has been launched.

## Where things stand

| Item | State |
|---|---|
| Phase 1, Phase 2 backend, Phase 2 UI | Implemented and merged to `main` |
| Dev DB migrations | All applied (2026-11-26). Nothing pending |
| Dealer roles and admin Phase 2 permissions (Giftory tenant) | **Done 2026-12-18.** `dealer:owner` (8 features), `dealer:staff` (3), `admin` (8), per runbook §7 |
| Backend (`admin.giftory.dev.oxohive.com`) | Up, health check OK |
| Dealer portal (`giftory-blue.vercel.app`) | Up |
| Storefront (`giftory-storefront.vercel.app`) | Up. Custom domain `giftory.dev.oxohive.com` does not respond |
| PR #3 deploy (CodeBuild) | **Not confirmed.** Nobody has checked the build that the merge triggered |
| End-to-end / integration tests | **Never run** on the Milestone 1 code |
| Browser test of any Phase 2 screen | **Never done** |

## Order of work

```
A (verify)  ──►  B (make dealer flow work)  ──►  E (acceptance run)
     │                                              ▲
     └──►  C (security and data)  ─────────────────┘
D (CI / infra hygiene) and F (mobile) run in parallel, any time
G (decisions) unblocks C3, C4, B4
```

Owner key: **Claude** = can be done from this machine with repo + dev DB access. **You** = needs AWS, Vercel or Supabase console access, a physical device, or a product decision. AWS credentials are not configured on this machine, so every AWS task is **You** (or **Claude** after `aws login`).

---

## Track A — Verify what is already merged

| ID | Task | Owner | Done when |
|---|---|---|---|
| A1 | Confirm the CodeBuild run for `3a21917` succeeded and the running ECS task uses that image | You (AWS) | Build is green; task definition image tag matches the commit |
| A2 | Run the dealer-journey integration suite: `cd apps/mercato && yarn test:integration:ephemeral src/modules/dealer_orders/__integration__` (Docker is available here) | Claude | 22 passed (one deliberate `test.fail()` counts as a pass). Test-side fixes for WS-B's registration change committed |
| A3 | Run the cross-tenant isolation spec (~75 routes) from WS-E | Claude | Passes, with known gap 8 still recorded as `test.fail()` |
| A4 | Run the Phase 1 regression suite (steps in [WS-E](../milestone-1/WS-E-migrations-isolation-e2e.md)); needs a **local** `DATABASE_URL`, not Supabase | Claude | Suite result recorded; US-002 marked Done or its failures listed |
| A5 | Re-run unit suites on `main` after the pull: `yarn test`, `yarn typecheck`, `yarn lint` (mercato); `npm test`, `npm run test:a11y` (dealer-portal) | Claude | Matches the Milestone 1 baseline: 1,101 passed, typecheck ≤ 146 errors, 300 + 160 passed |

## Track B — Make the dealer flow work on deployed dev

| ID | Task | Owner | Done when |
|---|---|---|---|
| B1 | Compare the live ECS task definition with [DELIVERY.md §3.1](../phase-2-ui/DELIVERY.md). `infra/ecs.tf` has no email provider, from-address, `APP_URL` or `DEALER_PORTAL_BASE_URL`, so invite/approval/assignment emails probably never send | You (AWS) | Written list of which variables are missing live |
| B2 | Add the missing variables through Terraform (`infra/ecs.tf`, `infra/ssm.tf`), add `DEALER_PORTAL_BASE_URL` to `.env.example` | Claude writes the change, You apply | `tofu plan` reviewed and applied; a test email arrives |
| B3 | Invite links point at the backend's `/reset/<token>` page instead of the portal. The link is built in `@open-mercato/core`; fix with an app-level override, not by editing `node_modules` | Claude | Owner and staff invite emails link to the dealer portal; unit test covers the URL |
| B4 | Decide how migrations run on deploy (today nothing runs them). Options: a CodeBuild step before the ECS update, or the existing `docker/scripts/init-or-migrate.sh` at container start | You decide, Claude implements | A deploy with a new migration applies it without manual steps; documented in the runbook |
| B5 | Check the backend trusts the dealer portal's forwarded client IP. If not, all dealers share one 5/hour registration rate-limit bucket | Claude | Test proves two client IPs get separate buckets through the BFF proxy |
| B6 | Re-upload product images. Anything uploaded before 2026-10-20 was on ephemeral disk and is lost | You | Every active product shows an image on the storefront |

## Track C — Security and data

| ID | Task | Owner | Done when |
|---|---|---|---|
| C1 | **Encrypt GSTIN/PAN.** Almost certainly stored in plain text on dev (the encryption map had a typo and never applied). Follow the exact steps in [WS-B](../milestone-1/WS-B-kyc-security.md): read-only confirm, add the map row for `dealer_onboarding:dealer_profile` only, restart, `rotate-encryption-key --dry-run`, then for real. Take a DB backup first | Claude runs, You approve the write | Read-only SQL shows ciphertext; admin detail page still shows the decrypted values |
| C2 | Confirm `TENANT_DATA_ENCRYPTION_FALLBACK_KEY` is in SSM and backed up somewhere safe. Dev runs on a derived fallback key with no Vault; losing it makes encrypted data unrecoverable. Must be done **before** C1 | You | Key location and backup recorded (not in the repo) |
| C3 | Known gap 8: admin write routes accept a `dealerProfileId` from another tenant, and assignment accepts unapproved dealers. Validate tenant ownership (and approval, for assignment) on assign/reassign, commission rule create, payout and adjustment | Claude | The `test.fail()` in the isolation spec is flipped to a normal passing test |
| C4 | Known gap 7: invite link is a permanent, non-revocable shared secret. Replace with admin-issued, single-use, expiring tokens (design in WS-B). Depends on decision G2 | Claude | Old-style links rejected after a cut-over date; new tokens expire and are single-use |
| C5 | Other dealer-org data (dealer users' email/name, audit snapshots) is probably unencrypted too. Audit and list what needs a map row | Claude | Findings documented; follow-up tasks created |
| C6 | `commissions` entity money columns are declared `integer` but the table is `numeric(18,0)`. Fix the declaration so `db:generate` stops proposing a downgrade | Claude | `yarn db:generate` produces no diff for these columns |
| C7 | Storefront address commands cannot check the tenant (system context has no tenant id). Plan and implement as its own reviewed change | Claude | Address commands scoped to tenant, with a test |

## Track D — CI and infrastructure hygiene

| ID | Task | Owner | Done when |
|---|---|---|---|
| D1 | Commit lockfiles (root `.gitignore` excludes `package-lock.json`), switch CI to `npm ci --ignore-scripts` | Claude | CI installs are reproducible |
| D2 | Add to CI: storefront typecheck + lint, dealer-portal `test:a11y`, mobile jest + tsc (separate job) | Claude | `buildspec.yml` runs them before the image build |
| D3 | Reconcile `infra/vercel.tf` with the real dealer-portal project (name `giftory`, the `packages/ui` install command), then `tofu import` it or drop the resource | You (Vercel token), Claude edits | `tofu plan` shows no drift for Vercel |
| D4 | Custom domains: `giftory.dev.oxohive.com` (storefront) and `dealer.giftory.dev.oxohive.com` do not respond although DNS points at Vercel. Attach them in Vercel and add the dealer verification TXT record | You (Vercel), Claude for `dns.tf` | Both return 200 over HTTPS |
| D5 | Fix the generic 401 "session expired" message in `packages/api-client` (WS-F only worked around it in the login form) | Claude | Wrong-password and expired-session give different messages everywhere |
| D6 | Reduce the 146 pre-existing typecheck errors in `apps/mercato` | Claude | Count goes down; stretch goal 0 and typecheck becomes a CI gate |
| D7 | Local cleanup: quote the two broken lines in `apps/mercato/.env` (158, 164); decide on `docs/checklist.md` (commit) and `apps/mercato/.ai/qa/email-capture.jsonl` (gitignore); delete merged branches | Claude / You | `git status` clean; only `main` remains |
| D8 | Update `CLAUDE.md` and `docs/phase-2-status.md`: both still describe pre-Milestone-1 state (migrations "not applied", branch "not merged") | Claude | Docs match `main` |

## Track E — Acceptance run on deployed dev

Runs after A, B1–B3 and C1.

| ID | Task | Owner | Done when |
|---|---|---|---|
| E1 | Smoke test, [DELIVERY.md §5.3](../phase-2-ui/DELIVERY.md): register a test dealer through an invite link, upload KYC, admin approves, dealer logs in | You + Claude | Every step passes on the deployed environment; evidence recorded |
| E2 | Full money path: place a real (test-mode) paid order, admin assigns it, commission snapshot and ledger credit appear, admin records a payout | You + Claude | Balances match by hand calculation |
| E3 | First browser pass of every Phase 2 screen (18 portal pages + admin screens): responsive, keyboard, light/dark | Claude (Playwright) + You | Issues logged and fixed or ticketed |
| E4 | Real screen-reader pass (NVDA or VoiceOver) on the dealer portal | You | Findings logged |
| E5 | Spec gaps: assignment shows all approved dealers with only capability hints (FEAT-011 req 2); no per-entry running balance (FEAT-013 req 5); `dealer_order.status_updated` has no consumer (FEAT-010 req 6) | Claude | Each implemented or explicitly deferred in the spec |
| E6 | Mark Phase 2 stories Done in `spec/phase-2/stories/` and add test evidence to FEAT-003/004/006 | Claude | Spec statuses match reality |

## Track F — Mobile app

| ID | Task | Owner | Done when |
|---|---|---|---|
| F1 | Verify a complete Razorpay payment on a physical device (field mapping is the known unknown) | You (device) + Claude | One test payment completes and the order shows as paid |
| F2 | Device-range pass: small and large screens, large accessibility text, Android hardware Back, deep links | You (devices) | Open `[ ]` items in `docs/checklist.md` closed or ticketed |
| F3 | Contrast audit of the mobile theme | Claude | Every text/background token pair meets WCAG AA |
| F4 | Add `apps/mobile/AGENTS.md` | Claude | File exists and is linked from `CLAUDE.md` |

## Track G — Decisions needed from you

| ID | Decision | Blocks |
|---|---|---|
| G1 | ADR-001 (region/currency) and ADR-002 (payout provider): both still "Proposed" | Phase 3 planning, real payouts |
| G2 | Move to single-use, expiring invite tokens? Is the unauthenticated `409 email already registered` acceptable (it reveals which emails are registered)? | C4 |
| G3 | Fix known gap 8 (recommended: yes) | C3 |
| G4 | How migrations run on deploy | B4 |
| G5 | `totalEarned`: commission only (current) or net of adjustments? | E2 |
| G6 | Block a payment retry while an earlier attempt is only `authorized`? Only matters with manual capture | — |
| G7 | Brand sign-off on the darker brass colour and input borders (changed for contrast) | — |
| G8 | Should the acceptance run include a non-zero commission rule and a real gateway order before dealers are onboarded? | E2 |

## After this milestone

Phase 3 (3D customization) onward, per [docs/architecture.md § Stack by phase](../../docs/architecture.md#19-stack-by-phase). A dealer-facing mobile app stays deferred until E1–E3 pass.

## Suggested first week

1. **Today:** A2, A3, A5 (Claude, no access needed). You: A1 and C2.
2. **Next:** B1 → B2 → B3 so emails work, then C1.
3. **Then:** E1 smoke test on deployed dev.
4. **In parallel:** D1, D2, D7, D8, C3, C6.
5. **You, any time:** decisions G2–G4 (they unblock C4, C3, B4).

## Log

- 2026-12-18 — Plan written. Dealer roles created and role ACLs synced on the dev DB (runbook §7); Q5 re-check matches the expected 8/8/3 features.
- 2026-12-18 — Mobile work done outside the agent plan: Expo SDK 58 upgrade, draggable `FloatingTabBar`, equal-size product cards, calmer Home, hide-on-scroll headers on every screen, hidden scrollbars (PR #4 and the follow-up PR). The mobile briefs (WS-D, WS-F) and baselines were refreshed accordingly. Still to do from this track: round search button beside the tab bar, floating "where you are" pill, occasion strip / hero carousel / Gift Finder (see `spec/mobile/IMPLEMENTATION-NOTES.md`).
