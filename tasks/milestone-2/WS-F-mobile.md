# WS-F — Mobile: commit the build fix, contrast audit, AGENTS.md

Lane L (parallel). Worktree `../giftory-wt/ws-f`, branch `m2/ws-f`, symlink `apps/mobile/node_modules` only. Plan tasks F3, F4, plus the build fix. Read [README.md](README.md) first.

**Do not stop, restart or touch the running Metro/ngrok processes.** The user is testing the app on a phone from the main checkout (`apps/mobile`). Work only in your worktree.

## 1 — Commit the `styled-components` fix

Milestone 1 added `legacy-peer-deps=true` to `apps/mobile/.npmrc`, so npm stopped installing `styled-components`, a peer dependency of `react-native-animated-nav-tab-bar`. The app then **cannot bundle** ("Unable to resolve module styled-components/native"). The fix was made in the main checkout (uncommitted): `"styled-components": "^4.4.1"` added to `dependencies` in `apps/mobile/package.json`.

- Make the same one-line change in your worktree's `package.json` (the symlinked `node_modules` already contains the package; **do not run `npm install`**, it would modify the shared tree). Keep the key order alphabetical like the file.
- Do not touch `.npmrc` (removing `legacy-peer-deps` brings back the ERESOLVE failure it was added to avoid) and do not generate `package-lock.json`: WS-D owns mobile's lockfile.
- Add a regression test: a Jest test that reads `package.json` and asserts every **peer dependency of every direct dependency that is not auto-installed under `legacy-peer-deps`** is declared — at minimum that `styled-components` is listed. A simple, honest version is fine: read `node_modules/react-native-animated-nav-tab-bar/package.json` `peerDependencies` and assert each peer is in the app's `dependencies`/`devDependencies`. Run it against the pre-fix `package.json` mentally or with a temporary revert to prove it would have failed; say how in the handoff.

## 2 — F3: contrast audit

The mobile checklist (`docs/checklist.md`, untracked in the main checkout; its content is summarised here) has "Check text and control contrast" open because no tooling existed.

- Write a small pure-TypeScript WCAG contrast function in `apps/mobile/src/theme/` (or a test helper) and a Jest test that computes the ratio for every **meaningful text-on-background and control pairing** in `theme.colors` for **both light and dark** palettes (for example text on background/surface/card, button text on each variant's background, disabled text on disabled background, tab-bar active/inactive on nav background, error/success/warning text on their surfaces). Thresholds: **4.5:1** normal text, **3:1** large text and UI component boundaries.
- Do not auto-"fix" colours silently. Failing pairs: list them in the handoff with the measured ratio and a suggested nearest-compliant value, and make the test **record** known failures in an explicit allow-list with a reason (so the suite is green but the debt is visible), unless the fix is a clear one-token change that does not alter the brand direction ("Atelier India": warm ivory canvas, deep-red accent). Brand colours need the user's sign-off (decision G7), so default to **allow-list and report**.

## 3 — F4: `apps/mobile/AGENTS.md`

Write it in the style of the other apps' `AGENTS.md` (read `apps/dealer-portal/AGENTS.md` and `apps/storefront/AGENTS.md` first for tone and length): how to run it (the README's Setup/Run, including the cloudflared/ngrok note: ngrok works, the README's cloudflared instructions failed on 2026-12-18 because the generated hostnames did not resolve), the conventions already in `apps/mobile/docs/design-system.md` (tokens, shared components, `useSingleTapNavigation`, `confirmDestructive`), what is out of scope (guest-only, Razorpay only, no native build verified), and the rule "never put the Razorpay Key Secret in this app". Then change the single sentence in the root `CLAUDE.md` ("`apps/mobile` has no `AGENTS.md` yet…") to point to it, and **nothing else** in `CLAUDE.md`.

## Owns

`apps/mobile/**` (not `package-lock.json`), `spec/mobile/**` (add a dated note about the findings if useful), the one `CLAUDE.md` sentence, your handoff.

## Validation

- `cd apps/mobile && npm run typecheck` → 0 errors. `npm test` → 44 + your new tests, 0 failed.
- If you can, also confirm the bundle: you cannot start a second Metro on 8081 while the user's is running, so **do not**; typecheck + Jest is the bar, and say that the live bundle was verified separately on 2026-12-18 (10 MB Android bundle, HTTP 200).
- `git diff --stat` shows only owned files.
