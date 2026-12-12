# Blackout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Forge app that models a team's Jira/Confluence dependencies, simulates losing people or documents, ranks single points of failure, checks document access, tests virtual fixes, and creates a Jira remediation issue.

**Architecture:** A pure TypeScript engine (`src/engine`) takes a `Model` and returns results; it makes no Forge calls. Forge resolvers import Jira data and store user-confirmed requirements, then return a `Model`. The Custom UI imports the engine directly and runs simulations in the browser.

**Tech Stack:** Forge (Custom UI, Resolver, KVS), TypeScript, React, Vite, React Flow, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-blackout-design.md`

Owners: **[UI]** = person on screens, `static/`, `manifest.yml`. **[ENG]** = teammate on `src/engine`, `src/integrations`, `src/resolvers`, `src/storage`. **[BOTH]** = together. Tasks 3–9 and 11–15 can run in parallel after Task 2.

## Global Constraints

- Node 22.x (22.23.4+) or 24.x (24.22.1+) for the Forge CLI. This machine has v26.9.0: switch first.
- Zero spend: no paid AI, no external hosting, no Forge LLMs. Check the Developer Console for billing requirements before the first deploy.
- Deadline 22 Dec 2026, 12 PM PT (2 PM CST). Core features frozen on 19 Dec.
- Score `R = 0.40C + 0.25B + 0.20K + 0.15A`, each 0 to 100. `unknown` never counts as met. A part with nothing to measure is left out and the other weights rescaled.
- Simulations never change live accounts, permissions or workflows. A virtual fix is never shown as done.
- Never show title or content of a page the viewer cannot open: show "restricted".
- A Jira issue is created only after explicit user confirmation.
- Results must come from the model, not from demo data. Another project gives its own results.
- Colours: Midnight `#0B1120`, Violet `#8B5CF6`, Failure `#EF4444`, Recovery `#22C55E`. Colour is never the only status signal.
- `src/shared/types.ts` changes need both people to agree.

## Review Focus

1. A work item with no assignee and no links: appears in the model, is `ok`, nothing crashes. (Task 9)
2. An unavailable or fix id that is not in the model: ignored, no crash. (Tasks 4, 7)
3. An empty model: score is `null`, never "resilient". (Task 6)
4. A permission check that errors or is forbidden: `unknown`, never `no`. (Task 8)
5. 500 work items and 40 people: single-point-of-failure scan finishes under 2 seconds. (Task 5)

---

## File Structure

```
manifest.yml, package.json, vitest.config.ts, tsconfig.json
src/shared/types.ts                  shared model types
src/engine/index.ts                  re-exports the public engine API
src/engine/simulate.ts               propagation
src/engine/spof.ts                   single points of failure
src/engine/score.ts                  resilience score
src/engine/recovery.ts               virtual fixes, suggestions, compare
src/integrations/jira.ts             fetch Jira snapshot, create issue
src/integrations/permissions.ts      access checks
src/engine/graphBuilder.ts           snapshot + confirmed -> Model
src/storage/requirements.ts          confirmed requirements in KVS
src/resolvers/index.ts               getModel, saveRequirement, createRemediationIssue
static/app/src/                      Vite + React UI
demo/seed-data/company.ts            fictional company Model (test and UI fixture)
demo/seed-data/seedJira.ts           creates the Jira demo project (run by a person)
tests/engine, tests/integrations
```

## Task 1: [UI] Repository and starter app

**Files:** Create `manifest.yml`, `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `README.md`, `static/app/` (Vite React app).

**Interfaces:** Produces a deployed starter Jira global page and `npm test` running Vitest.

- [ ] **Step 1: You do these (the assistant must not handle tokens)**
  - Create a free Atlassian developer site.
  - Create an API token and run `forge login` yourself.
  - In the Developer Console, check whether a payment method is required. If it is, stop and tell your teammate before going on.
- [ ] **Step 2: Switch Node.** Run `brew install node@24`, put it on PATH, then `node --version`. Expected: `v24.x` at 24.22.1 or later.
- [ ] **Step 3: Install the CLI and scaffold.** `npm i -g @forge/cli@latest`, then `forge create` in `/Users/zenspace/Desktop/Blackout` choosing the Jira global page template that uses Custom UI. Name the app `blackout`.
- [ ] **Step 4: Git.** `git init`, `.gitignore` for `node_modules`, `dist`, `.env`. Create a GitHub repo, push, add your teammate.
- [ ] **Step 5: Add Vitest.** `npm i -D vitest typescript`, script `"test": "vitest run"`. One placeholder test `tests/smoke.test.ts` asserting `1 + 1 === 2`. Run `npm test`. Expected: 1 passed.
- [ ] **Step 6: Deploy.** `forge deploy`, `forge install` on your developer site. Open the global page in Jira. Expected: the starter page loads.
- [ ] **Step 7: Commit** `chore: forge starter app`. Remove the placeholder test in Task 3.

## Task 2: [BOTH] Shared types, demo fixture, engine stubs

**Files:** Create `src/shared/types.ts`, `demo/seed-data/company.ts`, `src/engine/index.ts`. Test `tests/engine/fixture.test.ts`.

**Interfaces:**
- Produces the types in the design doc (`Node`, `Requirement`, `AccessCheck`, `Model`, `Result`, `Status`, `Access`) plus:
  - `Fix = { type: 'addBackup'; nodeId: string; personId: string } | { type: 'grantAccess'; personId: string; documentId: string } | { type: 'addApprover'; nodeId: string; personId: string }`
  - `Spof = { nodeId: string; newlyBlocked: string[]; milestonesHit: string[] }`
  - `Score = { score: number | null; parts: { C: number | null; B: number | null; K: number | null; A: number | null }; unknownChecks: number }`
- Produces `demoModel: Model` and `ids` (`alex, sarah, priya, runbook, deployGuide, payDeploy, securityApproval, integration, releaseQA, launch`) from `demo/seed-data/company.ts`.
- Produces `src/engine/index.ts` exporting `simulate`, `findSinglePointsOfFailure`, `resilienceScore`, `applyFix`, `suggestFixes`, `compareRuns` as stubs with the final signatures, so the UI compiles before the engine exists.

Fixture content: persons alex, sarah, priya; documents runbook, deployGuide; work payDeploy (owner options `[alex, sarah]`, knowledge options `[runbook]`), securityApproval (approval options `[priya]`), integration (prerequisite `[payDeploy]`), releaseQA (prerequisites `[integration]` and `[securityApproval]` as two requirements); milestone launch (prerequisite `[releaseQA]`). Access: alex/runbook `yes`, sarah/runbook `no`, sarah/deployGuide `yes`, alex/deployGuide `yes`.

- [ ] **Step 1: Failing test** `fixture.test.ts`: `demoModel` has 10 nodes; every requirement option id exists in `nodes`; every access check refers to existing nodes.
- [ ] **Step 2: Run** `npx vitest run tests/engine/fixture.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Write** `types.ts`, `company.ts`, `index.ts` stubs as above.
- [ ] **Step 4: Run.** Expected: PASS. Both people review `types.ts` before it merges.
- [ ] **Step 5: Commit** `feat: shared types and demo fixture`.

## Task 3: [ENG] `simulate`, basic propagation

**Files:** Create `src/engine/simulate.ts`. Test `tests/engine/simulate.test.ts`.

**Interfaces:** Consumes `Model`, `Result`. Produces `simulate(model: Model, unavailable: string[]): Result`.

Rules (from the design doc): a node is `blocked` if unavailable. Otherwise its status is the worst status of its requirements (`ok` < `unverified` < `blocked`). A requirement's status is the best status among its options. A node with no requirements is `ok`. `cause[nodeId]` lists the node ids that made it non-ok.

- [ ] **Step 1: Failing tests** (all on `demoModel`):
  - `nothing unavailable: every node is ok`.
  - `alex unavailable, sarah has no runbook access: payDeploy, integration, releaseQA, launch are blocked`; `securityApproval` stays `ok`.
  - `alex unavailable, sarah has runbook access: payDeploy is ok` (copy the model with sarah/runbook set to `yes`).
  - `alex unavailable and no backup: payDeploy blocked` (copy with owner options `[alex]`).
  - `priya unavailable: securityApproval, releaseQA, launch blocked; payDeploy and integration ok`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/simulate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Repeat evaluation until no status changes. Statuses only get worse, so this terminates.
- [ ] **Step 4: Run.** Expected: PASS. Delete `tests/smoke.test.ts`.
- [ ] **Step 5: Commit** `feat(engine): failure propagation`.

## Task 4: [ENG] Access rules, unknowns, cycles, multiple failures

**Files:** Modify `src/engine/simulate.ts`. Test `tests/engine/simulate.test.ts` (extend).

**Interfaces:** Same `simulate`. Rule added: a person can fill an `owner` requirement of work W only if available and, for every `knowledge` requirement of W, has access `yes` to at least one option. Any `no` rules the person out. Otherwise any `unknown` makes the person `unverified`.

- [ ] **Step 1: Failing tests:**
  - `access unknown: payDeploy unverified, downstream unverified, not blocked` (sarah/runbook removed from `access`).
  - `unknown does not hide a good backup: alex unavailable, sarah yes, a third person unknown: payDeploy ok`.
  - `two failures at once: alex and priya unavailable: launch blocked, cause includes both`.
  - `cycle terminates: A requires B, B requires A, nothing unavailable: both ok, call returns`.
  - `cycle with failure: A requires B, B requires A and C, C unavailable: A and B blocked`.
  - `unknown id in unavailable is ignored: simulate(demoModel, ['nope'])` equals the no-failure result.
- [ ] **Step 2: Run.** Expected: FAIL on the new tests.
- [ ] **Step 3: Implement** the qualification rule in the option evaluator.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): access rules and unknowns`.

## Task 5: [ENG] `findSinglePointsOfFailure`

**Files:** Create `src/engine/spof.ts`. Test `tests/engine/spof.test.ts`.

**Interfaces:** Consumes `simulate`. Produces `findSinglePointsOfFailure(model: Model): Spof[]`. Candidates are all `person`, `document` and `approval` nodes. `newlyBlocked` excludes the disabled node. Sorted by `newlyBlocked.length`, then `milestonesHit.length`, descending. Entries with nothing newly blocked are omitted.

- [ ] **Step 1: Failing tests:**
  - `demoModel: alex ranks first with newlyBlocked [payDeploy, integration, releaseQA]`, `milestonesHit [launch]`.
  - `priya is listed with securityApproval, releaseQA`.
  - `nothing is listed that blocks nothing` (sarah, deployGuide).
  - `a different model gives corresponding results`: a two-person model defined in the test, hand-computed expectation.
  - `500 work items and 40 people finish under 2000 ms` (generated model).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** by looping `simulate` per candidate.
- [ ] **Step 4: Run.** If the performance test fails, memoise per-node requirement lookups in `simulate`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): single points of failure`.

## Task 6: [ENG] `resilienceScore`

**Files:** Create `src/engine/score.ts`. Test `tests/engine/score.test.ts`.

**Interfaces:** Produces `resilienceScore(model: Model): Score`. C = mean over single-failure runs (every person, document, approval) of the percent of work items not blocked. B = percent of work items whose owner requirement has at least one option other than the first, with that option fully qualified. K = percent of (person, document) pairs implied by owner and knowledge requirements with access `yes`. A = percent of approval nodes with more than one option. `unknownChecks` = number of `unknown` pairs, counting missing checks. Parts with nothing to measure are `null` and the weights of the others are rescaled.

- [ ] **Step 1: Failing tests:**
  - `formula: parts 60, 70, 85, 80 give 70.5` (call an exported pure `combine(parts)`).
  - `null part is skipped and weights rescaled`: `combine({C: 100, B: null, K: null, A: null})` is `100`.
  - `empty model: score is null` (Review Focus 3).
  - `demoModel: B is 0 (sarah lacks access), unknownChecks is 0`.
  - `missing access check counts as unknown`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `resilienceScore` and `combine(parts: Score['parts']): number | null`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): resilience score`.

## Task 7: [ENG] Virtual fixes and comparison

**Files:** Create `src/engine/recovery.ts`. Test `tests/engine/recovery.test.ts`.

**Interfaces:** Produces:
- `applyFix(model: Model, fix: Fix): Model` returns a copy; the original is unchanged. `grantAccess` sets the check to `yes` and marks it `virtual`. Add `virtual?: boolean` to `AccessCheck` and `Requirement` in `types.ts` (agree with UI).
- `suggestFixes(model: Model, result: Result): Fix[]`: for each blocked work item, `addBackup` if its owner requirement has one option; `grantAccess` if a backup exists but access is `no`; `addApprover` if an approval has one option.
- `compareRuns(model: Model, fixes: Fix[], unavailable: string[]): { before: Result; after: Result; scoreBefore: Score; scoreAfter: Score }`.

- [ ] **Step 1: Failing tests:**
  - `grantAccess(sarah, runbook) with alex unavailable: payDeploy ok after, blocked before`.
  - `original model is not mutated`.
  - `fix with an unknown id returns the model unchanged` (Review Focus 2).
  - `suggestFixes for alex unavailable includes grantAccess(sarah, runbook)`.
  - `compareRuns: scoreAfter.score is greater than scoreBefore.score`.
  - `virtual fixes are flagged virtual`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): virtual fixes and comparison`.

## Task 8: [ENG] Access checks (do the spike first, Dec 11)

**Files:** Create `src/integrations/permissions.ts`. Test `tests/integrations/permissions.test.ts`.

**Interfaces:** Produces `type Fetcher = (path: string, init?: { method: string; body?: string }) => Promise<{ status: number; json(): Promise<any> }>` and `checkAccess(fetch: Fetcher, accountId: string, target: { kind: 'jira' | 'confluence'; id: string }): Promise<Access>`.

- [ ] **Step 1: Spike.** On the developer site, with a real second user, try Jira bulk permission check (`POST /rest/api/3/permissions/check`) and the Confluence content permission check for another account. Write what worked, which scopes, and whether an admin or a Confluence install is needed into `docs/access-spike.md`. Tell your teammate and the UI person the same day. If Confluence cannot check other users, mark that in the spike note: access becomes user-reported (design doc).
- [ ] **Step 2: Failing tests** with a fake `Fetcher`: `allowed true gives yes`, `allowed false gives no`, `403 gives unknown`, `thrown error gives unknown`, `malformed body gives unknown` (Review Focus 4).
- [ ] **Step 3: Run.** Expected: FAIL.
- [ ] **Step 4: Implement** against the endpoints the spike confirmed.
- [ ] **Step 5: Run.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: access checks`.

## Task 9: [ENG] Build the model from Jira data

**Files:** Create `src/engine/graphBuilder.ts`, `src/integrations/jira.ts`. Test `tests/engine/graphBuilder.test.ts`.

**Interfaces:** Produces:
- `type Snapshot = { issues: { key: string; summary: string; assigneeId: string | null; blockedBy: string[]; confluencePageIds: string[]; fixVersions: string[] }[]; people: { id: string; name: string }[] }`
- `buildModel(snapshot: Snapshot, confirmed: Requirement[], access: AccessCheck[]): Model`
- `fetchSnapshot(fetch: Fetcher, projectKeys: string[]): Promise<Snapshot>` in `jira.ts`.

Mapping: issue becomes a `work` node; assignee becomes an `owner` requirement; each blocked-by key a `prerequisite`; each Confluence page a `document` node plus a `knowledge` requirement; each fix version a `milestone` requiring its issues. All imported requirements are `source: 'jira'`, `confirmed: false`. A confirmed requirement with the same `nodeId` and `kind` replaces the imported one.

- [ ] **Step 1: Failing tests:**
  - `issue with no assignee and no links: node present, status ok after simulate` (Review Focus 1).
  - `assignee becomes owner requirement, unconfirmed`.
  - `blocked-by link becomes a prerequisite`.
  - `confirmed backup replaces the imported owner requirement, options [assignee, backup]`.
  - `duplicate Confluence page across issues makes one document node`.
  - `blocked-by cycle between two issues builds without error`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `buildModel` (pure) and `fetchSnapshot` (bounded: pages of 50, at most 200 issues).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: build model from Jira`.

## Task 10: [ENG] Storage and resolvers

**Files:** Create `src/storage/requirements.ts`, `src/resolvers/index.ts`. Modify `manifest.yml` scopes (agree with UI). Test `tests/integrations/resolvers.test.ts`.

**Interfaces:** Produces resolvers `getModel(): Promise<Model>`, `saveRequirement(req: Requirement): Promise<void>` (stores with `confirmed: true`, `source: 'user'`; replaces only the stored requirement with the same `refOf(req)`, keeps every other one, including others of the same node and kind), `removeRequirement(ref: RequirementRef): Promise<void>` (`RequirementRef = { nodeId, kind, primary }` from `src/shared/requirementRef.ts`: a node can have several requirements of one kind, so a requirement is identified by node, kind and its first option), and `createRemediationIssue({ projectKey, summary, description, confirmed }): Promise<{ key: string }>` which throws unless `confirmed === true`. Storage: `loadRequirements(): Promise<Requirement[]>`, `saveRequirements(list: Requirement[]): Promise<void>` in KVS.

- [ ] **Step 1: Failing tests** with a fake storage and fetcher: `createRemediationIssue without confirmed throws and makes no request`; `saveRequirement then getModel contains it as confirmed`; `a restricted document is returned with label "restricted"` (the model never carries its title when the viewer's fetch returned 403).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with `@forge/kvs` and `@forge/resolver`. Display reads use the viewing user's fetcher.
- [ ] **Step 4: Run.** Expected: PASS. Then `forge deploy` and call `getModel` from the UI shell.
- [ ] **Step 5: Commit** `feat: resolvers and storage`.

## Task 11: [UI] App shell and Dashboard

**Files:** Create `static/app/src/App.tsx`, `static/app/src/hooks/useModel.ts`, `static/app/src/views/Dashboard.tsx`, `static/app/src/theme.css`. Test `static/app/src/views/Dashboard.test.tsx`.

**Interfaces:** Consumes `resilienceScore`, `findSinglePointsOfFailure`, `Model`. Produces `useModel(): { model: Model; source: 'forge' | 'demo'; refresh(): void; loadedAt: string }`: calls the `getModel` resolver through `@forge/bridge` `invoke`, and uses `demoModel` when outside Jira. Shell has tabs Dashboard, Graph, Lab, Recovery.

- [ ] **Step 1: Failing test:** Dashboard on `demoModel` shows the score, the unknown-check count, "alex" as the top single point of failure with "3 work items", and the data age.
- [ ] **Step 2: Run.** Expected: FAIL. (Install `@testing-library/react` and `jsdom` first.)
- [ ] **Step 3: Implement** the shell and Dashboard in the design's dark style, light mode via `prefers-color-scheme`.
- [ ] **Step 4: Run.** Expected: PASS. `npm run dev` in `static/app` and look at it.
- [ ] **Step 5: Commit** `feat(ui): shell and dashboard`.

## Task 12: [UI] Graph view

**Files:** Create `static/app/src/views/Graph.tsx`, `static/app/src/lib/layout.ts`. Test `static/app/src/lib/layout.test.ts`.

**Interfaces:** Consumes `Model`, `Result`. Produces `toFlow(model: Model, result?: Result): { nodes: FlowNode[]; edges: FlowEdge[] }` (pure; layers: people and documents on top, work below, milestones at the bottom) and the `Graph` component with filter by node type and a detail panel listing a node's requirements, with unconfirmed ones marked "inferred".

- [ ] **Step 1: Failing tests:** `toFlow(demoModel)` gives 10 nodes and one edge per requirement option; a blocked node's label includes the text "Blocked" (not colour only); a node with source `jira` and `confirmed: false` has `inferred: true`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with React Flow.
- [ ] **Step 4: Run.** Expected: PASS. Look at it in the browser.
- [ ] **Step 5: Commit** `feat(ui): dependency graph`.

## Task 13: [UI] Simulation Lab

**Files:** Create `static/app/src/views/Lab.tsx`. Test `static/app/src/views/Lab.test.tsx`.

**Interfaces:** Consumes `simulate`, `toFlow`. Pick any number of nodes as unavailable, press Run, see blocked and unverified items with their causes, and the graph coloured and labelled.

- [ ] **Step 1: Failing test:** on `demoModel`, selecting alex and pressing Run shows "payDeploy Blocked" and, in the cause line, "alex"; with sarah/runbook access `unknown` it shows "Unverified".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): simulation lab`.

## Task 14: [UI] Confirm panel

**Files:** Create `static/app/src/views/ConfirmPanel.tsx`. Test `static/app/src/views/ConfirmPanel.test.tsx`.

**Interfaces:** Consumes resolvers `saveRequirement`, `removeRequirement`. Lists imported requirements as "inferred"; the user can confirm one, add a backup to an owner requirement, add a document to a work item, or add an approval alternative.

- [ ] **Step 1: Failing test:** adding sarah as a backup on payDeploy calls `saveRequirement` with `options` ending in sarah's id, `source: 'user'`, `confirmed: true`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS. Then try it against the deployed app.
- [ ] **Step 5: Commit** `feat(ui): confirm panel`.

## Task 15: [UI] Recovery view and Jira issue

**Files:** Create `static/app/src/views/Recovery.tsx`. Test `static/app/src/views/Recovery.test.tsx`.

**Interfaces:** Consumes `suggestFixes`, `applyFix`, `compareRuns`, resolver `createRemediationIssue`. Shows suggested fixes, lets the user tick some, shows before and after, and labels every applied fix "Virtual, not done". "Create Jira issue" opens a confirmation showing the exact text; only the confirm button sends `confirmed: true`.

- [ ] **Step 1: Failing tests:** ticking `grantAccess(sarah, runbook)` with alex unavailable shows payDeploy "Blocked" before and "OK" after, and a "Virtual" label; pressing "Create Jira issue" alone makes no resolver call; confirming makes one call with `confirmed: true`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): recovery and remediation issue`.

## Task 16: [BOTH] Demo data, end-to-end check, bonus gate (19–22 Dec)

**Files:** Create `demo/seed-data/seedJira.ts`, `docs/installation.md`, `docs/user-guide.md`; update `README.md`.

- [ ] **Step 1:** `seedJira.ts` creates about four projects and 30 to 50 issues with the payment-release story, a blocked-by chain, Confluence links and a fix version. A person runs it with their own token in an environment variable; the assistant does not handle the token.
- [ ] **Step 2: Walk the demo on the real site:** import, confirm sarah as backup, simulate alex out (blocked), see sarah lacks runbook access, virtual grant, retest (ok), create the Jira issue.
- [ ] **Step 3: By hand:** a page the viewer cannot open shows "restricted"; no simulation changed any live data; no issue was created without the confirm click.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: 20 Dec, only if all of the above works:** read the contest rules (pasted by you), then pick at most one bonus. Confirm in the Developer Console that a Rovo agent does not bill before building one.
- [ ] **Step 6: 21 Dec:** README, install guide, record the demo (4:45 outline in the blueprint), draft the entry.
- [ ] **Step 7: 22 Dec before 2 PM CST:** install on a clean site from the README, submit.
