# Launch prompts and coordinator checklist

**Nothing is launched.** Run only on the user's go-ahead. Briefs live in the main checkout at `/home/sheik-vm/personal/sample/giftory/tasks/milestone-2/` (untracked, so agents read them by absolute path; worktrees branched from `main` will not contain them).

## Coordinator pre-flight (before launching anything)

1. `df -h /` has **more than 6 GB** free (WS-A's production build and WS-D's scratch `npm ci` need it). It was 8.3 GB on 2026-12-18. If lower, ask the user before freeing anything (about 3.4 GB of Docker images are reclaimable, but other projects use Docker here).
2. Confirm with the user: **G3 (fix known gap 8)** before WS-C; the **email provider** is open for WS-B (it only adds plumbing); nobody wants the dev DB touched (the briefs forbid it).
3. Create worktrees per the README recipe: `ws-a` now; `ws-b`, `ws-d`, `ws-f` in parallel with it; `ws-c` after WS-A is merged; `ws-e` after WS-C.
4. Create the integration branch: `git branch milestone-2 main`. Merge finished workstreams into it; never into `main` without the user's go-ahead.
5. Do **not** touch Metro (port 8081) or ngrok (4040): the user is testing the mobile app from the main checkout.

## Order

```
now     : WS-A (Lane M)   +  WS-B, WS-D, WS-F (Lane L, parallel)
then    : WS-C (Lane M)   after WS-A merged and G3 confirmed
then    : WS-E (Lane M)   after WS-C merged
last    : coordinator merges, runs the full baseline table in README.md on the merged branch, writes PROGRESS.md
```

WS-D's mobile lockfile depends on WS-F's `package.json` change: merge WS-F first or let WS-D generate it last.

## Generic worker prompt

```
You are workstream <WS-X> of Giftory Milestone 2. Read, in this order:
/home/sheik-vm/personal/sample/giftory/tasks/milestone-2/README.md (ground rules, file ownership, baselines)
/home/sheik-vm/personal/sample/giftory/tasks/milestone-2/<brief file>
/home/sheik-vm/personal/sample/giftory/CLAUDE.md and the AGENTS.md of each app you edit.
Work ONLY in your own worktree /home/sheik-vm/personal/sample/giftory-wt/<ws> on branch m2/<ws> (create it with the README recipe if it does not exist). Never write to the shared dev database, never run tofu apply/aws, never push, never merge, never touch main, never `git add -A`. Stay inside your owned files; if you need a file you do not own, stop and put it in your handoff. Do not loosen tests to make them pass. Commit small, to your branch, staging files by path. When done, write tasks/milestone-2/handoff/<WS-X>.md in your worktree using the format below and commit it.
```

Per-workstream one-liners to append: `WS-A: brief WS-A-verify.md, worktree ws-a` · `WS-B: WS-B-email-config-ip.md, ws-b` · `WS-C: WS-C-security.md, ws-c` · `WS-D: WS-D-ci-hygiene.md, ws-d` · `WS-E: WS-E-invite-links.md, ws-e` · `WS-F: WS-F-mobile.md, ws-f`.

## Handoff format

```
Workstream and status: done / partly done / blocked
Plan task IDs covered:
Changed files (git diff --stat):
Commands run and results (exact command, pass/fail counts, compared with the README baseline):
Checks skipped, and why:
Findings outside my ownership (route/file, evidence, suggested owner):
New tasks or decisions for the coordinator:
Human steps still needed:
Disk free before/after, containers/worktrees left running (should be none):
Safe to merge: yes/no, with evidence
```

## What the coordinator verifies before each merge

- `git diff --stat main..m2/<ws>` touches only owned paths (no `node_modules` symlinks, no `.mercato`, no `.env`, no secrets).
- Re-run the workstream's validation commands on the merged branch; typecheck error count never above 146.
- **Human-eyes review:** `buildspec.yml`, `infra/**`, anything in `payouts`/`commissions`/`dealer_orders` money paths, auth or tenant-scope changes.
- Handoff claims match the diff; "skipped" items are carried into `PROGRESS.md`.
