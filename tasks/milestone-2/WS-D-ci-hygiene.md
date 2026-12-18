# WS-D — Lockfiles, more suites in CI, honest 401 messages

Lane L (parallel). Worktree `../giftory-wt/ws-d`, branch `m2/ws-d`, symlink `apps/dealer-portal/node_modules`, `packages/ui/node_modules`, `apps/mobile/node_modules`. Plan tasks D1, D2, D5. Read [README.md](README.md) first. **`buildspec.yml` is production CI with deploy rights: keep the diff small, comment every added line, and get a human review before merge.**

## D1 — commit lockfiles, use `npm ci` in CI

Today the root `.gitignore` excludes `package-lock.json`, so CI runs `npm install` and cannot use `npm ci`; installs are not reproducible. In scope: **`apps/dealer-portal`, `packages/api-client`, `packages/ui`** (the ones CI installs). Out of scope for now: storefront and mobile (not in CI yet) and mercato (uses `yarn.lock`, already committed).

1. Remove the `package-lock.json` ignore for those paths (a negation rule scoped to them, not a blanket delete), generate lockfiles with `npm install --package-lock-only --ignore-scripts` (this does not install into `node_modules`, so it is cheap on disk). Use `--legacy-peer-deps` if the app's `.npmrc` requires it.
2. Prove it: in a **scratch directory under the scratchpad, outside the repo**, copy the app and its `file:` deps' `package.json`s, run `npm ci --ignore-scripts` there, then `npm test`. This costs about 500 MB: delete it afterwards, and check `df -h /` first (needs more than 3 GB free).
3. Switch the `buildspec.yml` dealer-portal block from `npm install --no-audit --no-fund --ignore-scripts` to `npm ci --ignore-scripts`. Keep the `--ignore-scripts` reason comment; update the stale "no package-lock" comment.
4. **Do not commit anything large.** Report lockfile sizes in the handoff.

## D2 — run more suites in CI

Add, in `pre_build`, **before the Docker build**, steps that are cheap and need no browser:
- `apps/storefront`: `npm ci --ignore-scripts` (needs its lockfile: generate it as in D1; the storefront is then in scope for D1 too), `npm run typecheck`, `npm run lint`. Baseline: both pass on a clean install.
- `apps/mobile`: `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`. **Wait for WS-F's `styled-components` fix to be merged first or include `styled-components` in your lockfile generation from the worktree's `package.json`** (WS-F owns the `package.json` edit; coordinate through the coordinator: if it is not merged when you start, generate the mobile lockfile **last** and say so in the handoff).
- **Not in this change:** the Playwright accessibility suite (`npm run test:a11y`, 160 checks): it needs a browser in CodeBuild. Put the exact steps and estimated added minutes for adding it later in the handoff.
- Keep total added pre-build time in the handoff (estimate from local run times). Failing tests must still fail the build (no `|| true`).

## D5 — the generic 401 "session expired" message

`packages/api-client` maps every 401 to a "session expired" message; a **wrong password** therefore says "session expired" (WS-F worked around it in the login form only). Make the client distinguish "wrong credentials" (login endpoint) from "session expired" (any other authenticated call), without changing the HTTP contract. Add tests in `packages/api-client/tests/`. Then remove the login-form workaround **only if** the dealer-portal tests still pass and the message is still correct there (the login form is in your ownership; the rest of `apps/dealer-portal/src` is not).

## Owns

`buildspec.yml`, `.gitignore`, new lockfiles for `apps/dealer-portal`, `apps/storefront`, `apps/mobile`, `packages/api-client`, `packages/ui`, `packages/api-client/**`, the dealer-portal login form and its test, the CI section of `docs/testing.md`, your handoff.

## Validation

- `cd packages/api-client && npm test` → 8 + yours, 0 failed. `cd packages/ui && npm test` → 15/15. `cd apps/dealer-portal && npm test` → 300/300 or more. `npm run lint` 0 errors.
- The scratch `npm ci` run of D1 passes `npm test`.
- You cannot run CodeBuild. Instead validate the **shell logic** of each new `buildspec.yml` block by running the same commands locally in a scratch copy, and say so: "CI itself was not run."
- `git diff --stat` shows only owned files; `git status` shows no accidental `node_modules` or build output.
