# WS-F — Mobile: contrast audit and AGENTS.md

Lane L (parallel). Worktree `../giftory-wt/ws-f`, branch `m2/ws-f`, symlink `apps/mobile/node_modules` only. Plan tasks F3, F4. (The earlier build fix is no longer needed, see below.) Read [README.md](README.md) first.

**Do not stop, restart or touch the running Metro/ngrok processes.** The user is testing the app on a phone from the main checkout (`apps/mobile`). Work only in your worktree.

## 1 — Context: what already changed (2026-12-18, do not redo)

The app is now on **Expo SDK 58** (React 19.3, React Native 0.88, Reanimated 4). The old `styled-components` missing-peer problem (caused by `legacy-peer-deps` in `.npmrc`) is gone because its only user, `react-native-animated-nav-tab-bar`, was replaced by our own draggable `FloatingTabBar`. Also new: hide-on-scroll headers on every screen, equal-size product cards, a calmer Home, and light-mode tab bar colour `#4A0D1B`. Read `apps/mobile/README.md` and the 2026-12-18 section of `spec/mobile/IMPLEMENTATION-NOTES.md` first. Current baseline: Jest 81/81, `tsc` 0 errors, `expo-doctor` 20/20.

## 2 — F3: contrast audit

The mobile checklist (`docs/checklist.md`, untracked in the main checkout; its content is summarised here) has "Check text and control contrast" open because no tooling existed.

- Write a small pure-TypeScript WCAG contrast function in `apps/mobile/src/theme/` (or a test helper) and a Jest test that computes the ratio for every **meaningful text-on-background and control pairing** in `theme.colors` for **both light and dark** palettes (for example text on background/surface/card, button text on each variant's background, disabled text on disabled background, tab-bar active/inactive on nav background, error/success/warning text on their surfaces). Thresholds: **4.5:1** normal text, **3:1** large text and UI component boundaries.
- Do not auto-"fix" colours silently. Failing pairs: list them in the handoff with the measured ratio and a suggested nearest-compliant value, and make the test **record** known failures in an explicit allow-list with a reason (so the suite is green but the debt is visible), unless the fix is a clear one-token change that does not alter the brand direction ("Atelier India": warm ivory canvas, deep-red accent). Brand colours need the user's sign-off (decision G7), so default to **allow-list and report**.

## 3 — F4: `apps/mobile/AGENTS.md`

Write it in the style of the other apps' `AGENTS.md` (read `apps/dealer-portal/AGENTS.md` and `apps/storefront/AGENTS.md` first for tone and length): how to run it (the README's Setup/Run, including the cloudflared/ngrok note: ngrok works and is now the documented route; cloudflared quick tunnels failed on 2026-12-18 because the generated hostnames did not resolve), the conventions already in `apps/mobile/docs/design-system.md` (tokens, shared components, `useSingleTapNavigation`, `confirmDestructive`), what is out of scope (guest-only, Razorpay only, no native build verified), and the rule "never put the Razorpay Key Secret in this app". Then change the single sentence in the root `CLAUDE.md` ("`apps/mobile` has no `AGENTS.md` yet…") to point to it, and **nothing else** in `CLAUDE.md`.

## Owns

`apps/mobile/**` (not `package-lock.json`), `spec/mobile/**` (add a dated note about the findings if useful), the one `CLAUDE.md` sentence, your handoff.

## Validation

- `cd apps/mobile && npm run typecheck` → 0 errors. `npm test` → 44 + your new tests, 0 failed.
- If you can, also confirm the bundle: you cannot start a second Metro on 8081 while the user's is running, so **do not**; typecheck + Jest is the bar, and say that the live bundle was verified separately on 2026-12-18 (10 MB Android bundle, HTTP 200).
- `git diff --stat` shows only owned files.
