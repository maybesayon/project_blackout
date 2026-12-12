# Blackout: design

Date: 2026-12-10. Source: `Blackout_Complete_Project_Blueprint.pdf` (8 Dec). Where the two differ, this file wins.
Deadline: **22 Dec 2026, 12 PM PT (2 PM CST)**. Team of two.

## Why

A team can look healthy and still fail when one person or document is lost. Blackout models the dependencies, simulates the loss, shows what breaks, and retests a fix. It is a Codegeist 2026 entry.

The demo moment that must work: **a backup is named, but cannot open the runbook, so the work is still blocked.** Granting access (virtually) and retesting unblocks it.

## Goals

1. Build a dependency model from real Jira data, completed by users.
2. Simulate unavailable people, documents, approvals and tasks, including several at once.
3. Rank single points of failure.
4. Check whether owners and backups can open required documents.
5. Apply virtual fixes, rerun, compare.
6. Create a Jira remediation issue, only after the user confirms.

## Non-goals

- Continuous monitoring, financial impact, organization-wide discovery, external integrations.
- Teamwork Graph (preview, needs org admin, cost unknown). Revisit only if the contest rules make it clearly worth it.
- Any paid AI or hosting.

## Anti-goals

- Results hardcoded to the demo data. Another project must give its own results.
- Showing "resilient" when the evidence is missing.
- Leaking titles or content of pages the viewer cannot open.
- Judging people. Blackout assesses dependencies, never performance.
- Changing real permissions, accounts or workflows during a simulation.

## Constraints

- Zero spend. Forge billing may require a payment method: **check before first deploy**.
- Node 22.x (22.23.4+) or 24.x (24.22.1+) for the Forge CLI.
- 12 days. Core features stop on 19 Dec.

## Approaches: where do backups, documents and approvals come from?

| Option | Trade-off |
|---|---|
| A. Jira only (assignees, blocks links, linked pages) | Fastest. No backups or approvals, so the demo fails. |
| **B. Jira plus user confirmation (chosen)** | More UI work. Works on any project. |
| C. Jira custom fields | Little UI. Heavy setup for every team. |

## Model

Shared file `src/shared/types.ts`. Changing it needs both people to agree.

```ts
export type NodeType = 'person' | 'work' | 'document' | 'approval' | 'milestone';
export type Source = 'jira' | 'confluence' | 'user';
export type Access = 'yes' | 'no' | 'unknown';
export type Status = 'ok' | 'blocked' | 'unverified';

export interface Node { id: string; type: NodeType; label: string; ref?: string; source: Source }

// A node needs ALL of its requirements. A requirement needs ANY one of its options.
export interface Requirement {
  nodeId: string;
  kind: 'owner' | 'knowledge' | 'approval' | 'prerequisite';
  options: string[];          // node ids; first is the primary
  source: Source;
  confirmed: boolean;
}

export interface AccessCheck { personId: string; documentId: string; access: Access; checkedAt: string }

export interface Model { nodes: Node[]; requirements: Requirement[]; access: AccessCheck[] }

export interface Result {
  status: Record<string, Status>;     // by node id
  cause: Record<string, string[]>;    // node id -> node ids that caused it
}
```

Engine entry point: `simulate(model: Model, unavailable: string[]): Result`. It is pure: no Forge calls.

### Rules

- A person can fill an `owner` requirement only if available **and** able to open every document the work item needs. Access `no` rules them out. Access `unknown` gives `unverified`.
- A requirement with no usable option makes the node `blocked`. If its best option is unverified, the node is `unverified`.
- A node takes the worst status of its requirements, and that status passes to whatever depends on it.
- Propagation repeats until nothing changes. Statuses only get worse, so cycles terminate.
- An imported link is shown as unconfirmed until a user confirms it. It still counts in simulations.

### Single points of failure

Disable each person, document and approval in turn, run `simulate`, and rank by newly blocked work, then milestones.

### Score

`R = 0.40C + 0.25B + 0.20K + 0.15A`, each 0 to 100.

- C: average share of work items not blocked across the single-failure runs.
- B: share of work items with a usable backup.
- K: share of required (person, document) pairs with access `yes`.
- A: share of approvals with an alternative.

`unknown` never counts as met. A part with nothing to measure is left out and the other weights are rescaled. Show the number of unknown checks beside the score.

### Virtual fixes

Add a backup, assume access is granted, add an alternative approver. Each is applied to a copy of the model, labelled "virtual", and never counted as done.

## Screens

One Jira global page with four views:

1. **Dashboard:** score, unknowns, top single points of failure, data age, refresh.
2. **Graph:** dependency graph with filters and a detail panel. Add and confirm backups, documents and approvals here.
3. **Simulation Lab:** pick what is unavailable, run, see blocked and unverified items with their causes.
4. **Recovery:** pick virtual fixes, compare before and after, create the Jira issue.

Look: dark command-center style from the blueprint, readable in Jira light mode. Colour is never the only status signal.

## Stack

Forge, TypeScript, Custom UI with React and Vite, React Flow, Forge KVS, Vitest. No chart library unless history gets built.

## Data and permissions

- Jira: issues, assignees, issue links, versions (as milestones), remote links to Confluence pages.
- Stored: user-confirmed requirements and settings. Imported data is re-read on refresh.
- Reads for display run as the viewing user, so restricted items stay hidden. A saved item the viewer cannot open shows as "restricted".

### To confirm on 10–11 Dec (do these first)

1. Can the app check **another user's** access to a Confluence page? Expected: Confluence content permission check endpoint.
2. Can it check another user's access to a Jira issue? Expected: Jira bulk permission check, which may need admin rights.
3. Does the Jira app need a separate Confluence install?

If (1) fails: users mark access by hand in the confirm panel, labelled "user-reported". The demo still works but is weaker.

## Who does what

**UI owner** (this machine): `static/`, `manifest.yml`, deploys, demo data.
**Engine owner** (teammate): `src/engine/`, `src/integrations/`, `src/resolvers/`, `src/storage/`.
**Shared:** `src/shared/types.ts`.

| Dec | Engine and data | App and screens |
|---|---|---|
| 10–11 | Access checks spike | Forge setup, starter app deployed, demo data |
| 12–14 | Engine, failure ranking, score, tests | Dashboard, graph, Simulation Lab on fake data |
| 15–16 | Read real Jira and Confluence data | Confirm panel |
| 17–18 | Access checks, storage | Recovery screen, Jira issue creation |
| 19 | Both: integrate, freeze core | |
| 20 | Both: one bonus, if core works | |
| 21 | Both: README, video, submission draft | |
| 22 | Both: verify and submit | |

One GitHub repo, short branches, small pull requests. Add the teammate as a contributor in the Developer Console.

## Tests

Engine unit tests for: no backup; qualified backup; backup without access; unknown access; prerequisite chain; alternative approver; multiple failures; cycle.
By hand: restricted page is not disclosed; a virtual fix changes nothing live; the Jira issue is created only after confirmation.

## Left to the builder

Visual details, graph layout, KVS key shape, resolver names.

## Later, if time

Saved test history, issue panel, Rovo agent (confirm billing first), MCP, Marketplace.

## Open

- Contest rules for bonus prizes (not yet read).
- Whether the developer account requires a payment method.
