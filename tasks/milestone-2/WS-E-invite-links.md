# WS-E — Invite emails link to the dealer portal

Lane M, **after WS-C is merged**. Worktree `../giftory-wt/ws-e`, branch `m2/ws-e`. Plan task B3. Read [README.md](README.md) first.

## Problem

Dealer **owner and staff invite emails** link to the backend's own `/reset/<token>` page (`admin.giftory.dev.oxohive.com/reset/...`). A dealer should land in the **dealer portal** (`DEALER_PORTAL_BASE_URL`, today `https://giftory-blue.vercel.app`). The link is built inside `@open-mercato/core`, so it cannot be fixed by editing the module that sends it.

## Constraints

- **Never edit `node_modules/@open-mercato/**`.** Use the app-level override pattern from `CLAUDE.md`: a file at the same path under `apps/mercato/src/app/api/...` (see `src/app/api/auth/login/route.ts` and the attachments overrides for examples), or a subscriber/command-level hook if that is where the link is composed. Find where the link is built first (`grep -rn "reset/" apps/mercato/node_modules/@open-mercato/core/dist | head`, and `dealer_org_rbac/commands`, `dealer_org_rbac/subscribers`), then pick the smallest seam. **If no clean seam exists, stop and report options in the handoff instead of forking core code.** That is a contract decision for the coordinator.
- The portal must already have a page that accepts the token. Check `apps/dealer-portal/src/app` for the reset-password route and which query/path shape it expects, and match it. If the portal route is missing or shaped differently, report that; do not edit `apps/dealer-portal` (WS-B/WS-D own parts of it).
- The base URL comes from `DEALER_PORTAL_BASE_URL` (WS-B adds it to Terraform and `.env.example`). Read it through the app's existing env access pattern. If unset, fall back to the current behaviour (backend link) rather than producing a broken URL, and log at `warn` **without** tenant ids or emails.
- Tokens must not appear in logs.

## Owns

`apps/mercato/src/modules/dealer_org_rbac/**`, one new override under `apps/mercato/src/app/api/**` if needed, tests, your handoff, the endpoint note in `docs/dealer-marketplace-api.md` for staff invite only (WS-C owns the known-gaps section).

## Validation

- `yarn test --no-coverage` → baseline plus your tests, 0 failed. `yarn typecheck` ≤ 146 errors, none new in your files. `yarn lint` 0 errors.
- Tests prove: owner invite and staff invite emails contain a link beginning with `DEALER_PORTAL_BASE_URL` and the right path for the token; with the env var unset the old link is still produced; the token is not logged.
- `yarn generate` if you added a route file; say so.
- Not verifiable here, so list it in the handoff for the acceptance run (E1): a real email arriving and the link working end to end.
