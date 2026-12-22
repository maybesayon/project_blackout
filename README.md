# Blackout

**Crash-test your organization before reality does.**

Blackout is a Jira app (built on Atlassian Forge) for organizational chaos engineering. It builds a dependency model of your people, work, documents and approvals, simulates losing any of them, shows what breaks, and retests a fix before anyone changes anything for real.

The moment it is built around: **a named backup is not enough if they cannot open the runbook.** Blackout shows the work that stays blocked, then shows it unblocked once access is (virtually) repaired.

## What it does

| View | What you get |
|---|---|
| Dashboard | A modeled resilience score, how many access checks are still unknown, and the top single points of failure |
| Graph | The dependency graph. Dashed lines are inferred from Jira and not yet confirmed |
| Confirm | Add and confirm what Jira cannot tell us: backups, required documents, alternative approvers |
| Lab | Pick anything as unavailable, run, and see what is Blocked or Unverified and why |
| Recovery | Try suggested fixes virtually, compare before and after, then (after you confirm) create one Jira issue |

## Principles

- **Deterministic and explainable.** The engine is plain TypeScript graph logic. No AI service, no external hosting.
- **Unknown stays unknown.** If access could not be checked it is shown as unverified, never assumed. With no evidence the score says "Not enough evidence".
- **Simulations change nothing.** Virtual fixes are labelled "Virtual, not done". A Jira issue is created only after an explicit confirmation.
- **Permission-aware.** Documents the viewer cannot open appear as "restricted".

The score is `R = 0.40C + 0.25B + 0.20K + 0.15A` (continuity, backups, knowledge access, alternative approvals). The weights are design choices, not an industry standard, and the score is a modeled indicator, not a prediction.

## How it works

```
Jira (issues, assignees, links) ─┐
Confluence (page access checks) ─┼─> model (people, work, documents, approvals)
User confirmations (Forge KVS)  ─┘            │
                                   src/engine (simulate, spof, score, recovery)
                                              │
                              Custom UI (React): Dashboard, Graph, Confirm, Lab, Recovery
```

- `src/engine/`: the pure engine. A node needs all of its requirements; a requirement needs any one of its options.
- `src/shared/`: the shared model types.
- `src/resolvers/`, `src/integrations/`, `src/storage/`: Jira and Confluence access and storage.
- `static/main-custom-ui/`: the Custom UI.
- `demo/seed-data/`: a fictional company and a script that creates it in your Jira.

## Get started

See [docs/installation.md](docs/installation.md) to install it on your own site and [docs/user-guide.md](docs/user-guide.md) for a walkthrough.

```bash
npm install && npm test          # engine and seed tests
cd static/main-custom-ui && npm install && npm test   # UI tests
```

## Status

Built for Codegeist 2026. The engine, all five views, the Jira import, live Confluence access checks (verified on a real site with a restricted page, as a Confluence administrator), saved confirmations and Jira issue creation are built and tested. Inside Jira the app reads your live data (the Dashboard badge says "Live Jira data"); opened outside Jira it previews with built-in demo data ("Demo data").

Limits to know about:
- At most 200 open work items are read. If there are more, the Dashboard says the score may look safer than it is.
- Checking whether *another* person can open a page needs the viewer to be a Confluence administrator. Otherwise the answer is shown as "unknown", never as "no access".
- A page the viewer cannot open appears as "restricted".

Design: [docs/superpowers/specs/2026-12-10-blackout-design.md](docs/superpowers/specs/2026-12-10-blackout-design.md).
