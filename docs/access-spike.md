# Access-check spike

12 Dec 2026. Task 8, step 1.

**Status, 21 Dec: confirmed on `project-blackout.atlassian.net`**, both directly and through the deployed app, with a Confluence administrator as the viewer.

## Short answer

| Question | Answer |
|---|---|
| Can Confluence check another user's access to a page? | **Yes**, but the caller needs the *Confluence Administrator* global permission. |
| Can Jira check another user's access to an issue? | **Yes**, but the caller needs *Administer Jira*. |
| Does it work for any account id? | The request takes an arbitrary account id. Behaviour for an unknown id is not documented. |
| Is a Confluence install needed? | Yes. The app must also be installed on Confluence. |
| Can the app itself (`asApp`) do it, whoever is viewing? | **Not confirmed.** No official statement found. |

So user-reported access is **not** needed yet, but automatic checks may only work when the person looking is an admin. Everyone else gets `unknown`.

## Confluence

`POST /wiki/rest/api/content/{pageId}/permission/check`

```json
{ "subject": { "type": "user", "identifier": "<accountId>" }, "operation": "read" }
```

- Response: `{ "hasPermission": boolean, "errors": [...] }`.
- Checks site permission, space permission and page restrictions.
- Scope: `read:confluence-content.permission` (classic) or `read:content.permission:confluence` (granular).
- Checking someone else needs *Confluence Administrator*. Checking yourself needs only site access.
- Source: <https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-content-permissions/>

## Jira

`POST /rest/api/3/permissions/check`

```json
{ "accountId": "<accountId>", "projectPermissions": [{ "permissions": ["BROWSE_PROJECTS"], "issues": [10010] }] }
```

- The response lists, per permission, the issue ids the user can access.
- Scope: `read:jira-work` (classic) or `read:permission:jira` (granular).
- Checking someone else needs *Administer Jira*. Connect apps are exempt; the docs do not say Forge apps are.
- **Invalid issue ids are ignored**, so a missing id looks like "no access". Confirm the issue exists before recording `no`. Issue ids are numbers, not keys.
- Source: <https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/>

The shared model only records person → document access, so the demo depends on the Confluence check, not the Jira one.

## Install and manifest (for the UI owner)

- `manifest.yml` needs `app.compatibility` with `jira: required: true` and `confluence: required: false`, plus the Confluence scope above.
- After `forge deploy`, install on Jira, then on Confluence.
- Risk: on 6 Dec a developer reported that with exactly this setup, every `asApp()` call from Jira to Confluence returned `401 scope does not match`. No fix posted. <https://community.developer.atlassian.com/t/codegeist-2026-jira-required-app-gets-401-scope-does-not-match-calling-confluence-as-the-app/104572>
- Docs: <https://developer.atlassian.com/platform/forge/app-compatibility/>. It says apps of this kind can only be listed on Marketplace as **paid** apps, which affects the Marketplace bonus.

## Options

| | How | Trade-off |
|---|---|---|
| A (proposed) | Call the check endpoints `asUser()` | Simple. Works when the viewer is a Confluence admin; otherwise `unknown`. Enough for the demo. |
| B | Offline impersonation: read the page `asUser(accountId)`, with `allowImpersonation: true` on the read scope | Needs no admin viewer. Lets the app act as other users, which is a much larger permission to ask for. Not confirmed to work from a UI resolver or across products. |
| C | Users mark access by hand, labelled "user-reported" | Always works. Weakest demo. |

The planned `checkAccess(fetch, ...)` works with A either way: a 403 or any error gives `unknown`, never `no`.

## Live results (13 Dec)

Run from a signed-in browser session on the test site, as an account that is **not** a Jira or Confluence admin. This is not the same as running inside the deployed Forge app.

| Check | Result |
|---|---|
| Confluence, own access to a page | `200`, `hasPermission: true` |
| Confluence, another user's access | `403` `PermissionException` |
| Confluence, a page id that does not exist, or an unknown account id | `403`, the same |
| Jira, own permissions | `200` |
| Jira, another user's permissions | `403` "Only Jira administrators and Connect apps can perform this operation." |

What this means: a viewer who is not an admin sees `unknown` for everyone else's access. `checkAccess` already maps `403` to `unknown`. For the demo, the person viewing needs to be a **Confluence administrator**.

## Admin results (21 Dec)

Run by a Confluence administrator on the seeded demo site, where the "Deployment runbook" page is restricted away from the person playing Sarah.

| Check | Result |
|---|---|
| Admin asks whether Sarah can read the runbook (browser session) | `200`, `hasPermission: false` |
| Admin asks the same for themselves | `200`, `hasPermission: true` |
| Deployed app, admin viewing, Alex unavailable, Sarah confirmed as backup | "Deploy payment gateway" is **Blocked**, caused by Sarah, the runbook and Alex |
| Same app, access checks | 0 unknown, no failures logged |

So option A (call the check as the viewing user) is the design, and no fallback is needed.

## Not tested

- The deployed app with a **non-admin** viewer. The browser test above shows Confluence answers `403`, which `checkAccess` reports as `unknown`.
- The Jira check for another user. The model does not need it.
- `asApp()`. Not used.
