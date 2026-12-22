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

   This writes your own app id into `manifest.yml`. To try the existing app instead, ask its owner to install it on your site and skip this step.

4. Deploy and install. Install on **Jira first**, then on Confluence (Jira is the required product, Confluence the optional one):

   ```bash
   forge deploy -e development
   forge install -e development --product jira --site your-site.atlassian.net
   forge install -e development --product confluence --site your-site.atlassian.net
   ```

   Skip the Confluence line and Blackout still works, but pages stay unnamed and nobody's access to them can be checked: every check shows "unknown". If a later version asks for new permissions, run `forge install --upgrade` with the same options, for both products, and approve them. The permissions the app requests are listed under `permissions.scopes` in `manifest.yml`.

5. Open **Apps > Blackout** in Jira.

## Demo data (optional)

The app shows built-in demo data until it is connected to your Jira. To create the fictional company in your own site, run the seed script. It creates four projects and 36 issues, labelled `blackout-demo`, and refuses to run twice. It needs your site, email and a new API token as environment variables. Never paste the token anywhere else.

To reproduce the story where **the backup cannot open the runbook**, you need three things:

- **A second person on the site** (invite them first). They play Sarah, so use someone other than yourself.
- **`SEED_CONFLUENCE_SPACE`**, which creates the pages and restricts the Deployment runbook to Alex and whoever runs the seed. Without it there are no documents, so no access gap.
- **`SEED_USERS`**, which says who plays whom. Anyone left out is assigned to you.

```bash
SEED_SITE=your-site.atlassian.net SEED_EMAIL=you@example.com SEED_API_TOKEN=... \
SEED_CONFLUENCE_SPACE=SD \
SEED_USERS="alex=<your account id>,sarah=<their account id>" \
node demo/seed-data/seedJira.ts
```

Account ids are in the profile URL (`/people/<id>`). The seed runner can open the restricted runbook, so they should play Alex or not appear in `SEED_USERS`, never Sarah.

Jira does not record who the backup is, so after seeding, open **Confirm** and add Sarah as an owner of "Deploy payment gateway". Then the Lab and Recovery walkthrough in the [user guide](user-guide.md) works as written. To see who can open a document, view the app as a Confluence administrator.

The data is only ids and names of issues and pages. Blackout stores nothing but the requirements you confirm (ids, no titles or page content), in Forge storage.

## Check it works

Use Node 22.23.4+ or 24.22.1+ here too (`nvm use` reads `.nvmrc`).

```bash
npm test                              # engine and seed tests
npm run typecheck
cd static/main-custom-ui && npm test && npm run typecheck
```

## Costs

Blackout uses no paid services, no external hosting and no AI APIs. Forge itself meters usage above a free monthly allowance; check the billing notes in your Developer Console.
