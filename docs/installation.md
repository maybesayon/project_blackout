# Installation

## You need

- A free Atlassian developer site with Jira (https://go.atlassian.com/cloud-dev).
- Node.js **22.23.4+ or 24.22.1+** (an LTS release; newer non-LTS versions such as 26 do not work with the Forge CLI).
- The Forge CLI: `npm i -g @forge/cli@latest`.

## Install

1. Log in with your own Atlassian API token (never share or commit it):

   ```bash
   forge login
   ```

2. Install dependencies and build the UI:

   ```bash
   npm install
   cd static/main-custom-ui && npm install && npm run build && cd ../..
   ```

3. Register your own copy of the app. In the Developer Console create a Developer Space, then:

   ```bash
   forge register
   ```

   This writes your own app id into `manifest.yml`.

4. Deploy and install:

   ```bash
   forge deploy -e development
   forge install -e development --product jira --site your-site.atlassian.net
   ```

   If a later version asks for new permissions, run `forge install --upgrade` with the same options and approve them. The permissions the app requests are listed under `permissions.scopes` in `manifest.yml`.

5. Open **Apps > Blackout** in Jira.

## Demo data (optional)

The app shows built-in demo data until it is connected to your Jira. To create the fictional company in your own site, follow the header of `demo/seed-data/seedJira.ts` (it needs your site, email and a new API token as environment variables, and optionally account ids to cast the people). It creates four projects and 36 issues, labelled `blackout-demo`, and refuses to run twice.

## Check it works

```bash
npm test                              # engine and seed tests
npm run typecheck
cd static/main-custom-ui && npm test && npm run typecheck
```

## Costs

Blackout uses no paid services, no external hosting and no AI APIs. Forge itself meters usage above a free monthly allowance; check the billing notes in your Developer Console.
