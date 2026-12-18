# WS-B — Email configuration in Terraform, and client-IP trust

Lane L (parallel). Worktree `../giftory-wt/ws-b`, branch `m2/ws-b`, symlink `apps/dealer-portal/node_modules` and `packages/ui/node_modules` only. Plan tasks B2 (code half) and B5. Read [README.md](README.md) first.

## B2 — add the missing email/base-URL variables to Terraform (write the change, never apply it)

`infra/ecs.tf` has **no** email provider, from-address, `APP_URL` or `DEALER_PORTAL_BASE_URL`, so invite, approval and assignment emails probably never send. The live task definition has **not** been checked (B1 is yours-the-human, needs AWS). So:

1. Read `tasks/phase-2-ui/DELIVERY.md` §3 and §3.1 for the exact variable list the app expects, and cross-check by grepping the mercato code (`grep -rn "process.env\." apps/mercato/src/modules/{dealer_onboarding,dealer_org_rbac,dealer_orders} | grep -i "url\|mail\|from"`) and the email-channel modules the app ships (`channel_ses`, `channel_resend`, …) for the real names. Do not invent variable names.
2. Add to `infra/ecs.tf` (as `environment`) the **non-secret** values: `APP_URL` (`https://admin.giftory.dev.oxohive.com`), `DEALER_PORTAL_BASE_URL` (`https://giftory-blue.vercel.app`, as a **variable** with that default, since the portal URL may change), and the from-address (variable, no default that looks real; documented). **Secrets** (any provider API key/credentials) go through `infra/ssm.tf` as `SecureString` references with `valueFrom`, never as literals, matching how `TENANT_DATA_ENCRYPTION_FALLBACK_KEY` is wired. Which provider (SES, Resend, …) is a product decision: **pick nothing**; add the plumbing for the provider the code reads and list the choice as an open question in the handoff.
3. Add `DEALER_PORTAL_BASE_URL` and the new vars to `apps/mercato/.env.example` with comments (no real values).
4. Validate with `cd infra && tofu fmt -check && tofu validate`. **`tofu plan` will need credentials you do not have; do not try to supply any.** If `validate` needs `tofu init`, run `tofu init -backend=false` only. Never touch `terraform.tfstate*` (they are in the folder; do not read or modify them).
5. Update `DELIVERY.md` §3 so it matches what you added, and write in the handoff the exact **human steps**: which SSM parameters to create (names only), the `tofu apply` target, and how to confirm an email actually sends (B1/E1).

## B5 — does the backend trust the portal's forwarded client IP?

Registration is rate-limited (5 per hour per IP). If the backend sees every dealer arriving from the portal's BFF (Vercel) IP, **all dealers share one bucket**.

1. Find how the BFF (`apps/dealer-portal/src/app/api/om/**`) forwards requests and which headers it sets (`x-forwarded-for`, etc.).
2. Find how the backend derives the client IP for the registration rate limit (`grep -rn "x-forwarded-for\|clientIp\|rateLimit" apps/mercato/src/modules/dealer_onboarding apps/mercato/src/lib 2>/dev/null` and the framework's rate-limit helper).
3. Decide, with evidence: (a) already correct, (b) the portal must forward the **original** client IP in a header the backend trusts, or (c) the backend must be configured to trust the portal as a proxy.
4. Fix **only** on the portal side (BFF forwards the real client IP, never trusting a client-supplied header blindly: take it from the platform's own header, e.g. Vercel's `x-vercel-forwarded-for`/`x-real-ip`, and overwrite any inbound `x-forwarded-for`). Add a test in `apps/dealer-portal/tests/` proving two different client IPs produce different forwarded values and that a spoofed inbound header is not passed through.
5. If the fix needs a **backend** change (c), do **not** make it. Write it up as a new task for Lane M with the exact file and change.

## Owns

`infra/ecs.tf`, `infra/ssm.tf`, `infra/variables.tf`, `apps/mercato/.env.example`, `apps/dealer-portal/src/app/api/**`, `apps/dealer-portal/tests/**` (new files only), DELIVERY.md §3, your handoff.

## Validation

- `cd infra && tofu fmt -check && tofu validate` clean (or the reason it cannot run).
- `cd apps/dealer-portal && npm test` → 300 + your new tests, 0 failed; `npm run lint` 0 errors; `npm run typecheck` clean (this needs `packages/ui` deps: the symlink covers it).
- `git diff --stat` shows only files you own. **No secret values anywhere in the diff.**
