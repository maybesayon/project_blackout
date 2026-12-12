# Access-check spike

12 Dec 2026. Task 8, step 1.

**Status: from Atlassian's documentation only. Nothing here has been run against `project-blackout.atlassian.net` yet.** The live tests at the bottom decide the design.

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

## Live tests still to run

Needs a second user on the test site with a page restricted away from them.

1. As a Confluence admin, call the Confluence check for the second user on the restricted page (expect `false`) and on an open page (expect `true`).
2. The same from the deployed app with `asUser()`, after the app is installed on Confluence.
3. The same with `asApp()`, to see whether a non-admin viewer can be supported.
4. The same as a non-admin (expect 403).
5. The Jira check for the second user, with one real and one non-existent issue id.
