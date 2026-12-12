# Engine owner handoff

You are building the **engine and data side** of Blackout, a Forge app for the Codegeist 2026 hackathon (deadline **22 Dec 2026, 12 PM PT**). Your teammate builds the screens. Work only in your own folders so you never conflict.

## Read first (in this order)

1. `docs/superpowers/specs/2026-12-10-blackout-design.md` (what and why, the rules the engine must follow)
2. `docs/superpowers/plans/2026-12-11-blackout-build.md` (your tasks are the ones tagged **[ENG]**: 3, 4, 5, 6, 7, 8, 9, 10)
3. `src/shared/types.ts` and `demo/seed-data/company.ts` (the contract and the demo data your tests use)

## Setup

```bash
git clone https://github.com/maybesayon/project_blackout.git && cd project_blackout
git switch build-blackout && git switch -c engine
export PATH=/opt/homebrew/opt/node@24/bin:$PATH   # Node 22.23.4+ or 24.22.1+ is required; Node 26 does not work
npm install && npm test                            # expect 4 passing tests
```

Accept the GitHub invitation and the Forge contributor invitation first. Run `forge login` yourself in your own terminal with your own token. Never paste tokens into chat or commit them.

## Rules

- **Your folders:** `src/engine/`, `src/integrations/`, `src/resolvers/`, `src/storage/`, `tests/`.
- **Not yours:** `static/`, `manifest.yml` (your teammate owns them; ask for a scope change in a message). `AGENTS.md` is generic Forge template text about UI Kit; ignore it, it does not apply to the engine.
- `src/shared/types.ts` is shared: change it only after both of you agree.
- `src/engine/index.ts` currently holds **stubs with the final signatures**. Keep every exported signature identical. Put each real implementation in its own file (`simulate.ts`, `spof.ts`, `score.ts`, `recovery.ts`) and re-export it from `index.ts`, so the UI keeps compiling.
- Test-first for every task: write the failing test, watch it fail, implement, watch it pass, then commit. The plan lists the exact test names and assertions.
- The engine is pure TypeScript with no Forge calls. Never hardcode demo data into it: the fixture is only for tests.
- Unknown access is never treated as "no" and never as "yes".
- Commit after each task, push `engine`, open a small pull request into `build-blackout`.

## Do today (11-12 Dec): Task 8 step 1, the access-check spike

The demo depends on checking whether **another** person can open a Confluence page or Jira issue. Find out which API does that, which scopes it needs, whether an admin or a Confluence install is required, and whether it works for an arbitrary account id. Write the answer in `docs/access-spike.md` and tell your teammate the same day. If Confluence cannot do it, say so: access becomes user-reported and the design changes slightly.

You need access to the test site `https://project-blackout.atlassian.net` (ask your teammate to invite you). The app is already installed there in the `development` environment.

## Then, in order

Task 3 (simulate), Task 4 (access rules, unknowns, cycles), Task 5 (single points of failure), Task 6 (score), Task 7 (virtual fixes and comparison), Task 9 (build the model from Jira), Task 8 steps 2 to 6 (access checks), Task 10 (storage and resolvers).

Tasks 3 to 7 come first because the screens are waiting on them. Target: merged by **14 Dec**. Tasks 8 to 10 by **18 Dec**. Core features freeze on **19 Dec**.

## Done means

`npm test` and `npm run typecheck` both pass, and each task's `Expected:` lines in the plan match what you see.
