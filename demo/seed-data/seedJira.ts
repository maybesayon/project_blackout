// Creates the demo company in YOUR Jira (and optionally Confluence) site.
//
//   SEED_SITE=project-blackout.atlassian.net SEED_EMAIL=you@example.com \
//   SEED_API_TOKEN=... node demo/seed-data/seedJira.ts
//
// Optional:
//   SEED_USERS="alex=<accountId>,sarah=<accountId>,priya=<accountId>,dana=<accountId>"
//       Who plays whom. Missing roles are assigned to you. Invite people to the site first.
//   SEED_CONFLUENCE_SPACE=<space key>   also create the pages and restrict the runbook to Alex.
//
// Run it yourself with your own token. Never paste the token anywhere else.
import { pathToFileURL } from 'node:url';
import { docs, issues, projects, type Role } from './story.ts';

export type Api = (method: string, path: string, body?: unknown) => Promise<{ status: number; json: any }>;
export interface Config {
  site: string;
  users: Partial<Record<Role, string>>;
  confluenceSpace?: string;
  log?: (msg: string) => void;
}

const LABEL = 'blackout-demo';
const ok = (s: number) => s >= 200 && s < 300;

export const blockedByLink = (issue: any, blockerKey: string): boolean =>
  (issue?.fields?.issuelinks ?? []).some((l: any) => l.type?.name === 'Blocks' && l.inwardIssue?.key === blockerKey);

export async function seed(api: Api, cfg: Config): Promise<{ created: number; warnings: string[] }> {
  const log = cfg.log ?? (() => {});
  const warnings: string[] = [];
  const warn = (m: string) => { warnings.push(m); log(`WARNING: ${m}`); };

  const existing = await api('GET', `/rest/api/3/search/jql?jql=${encodeURIComponent(`labels = ${LABEL}`)}&maxResults=1`);
  if (existing.json?.issues?.length) throw new Error(`Issues labelled "${LABEL}" already exist. Delete them first to reseed.`);

  const me = (await api('GET', '/rest/api/3/myself')).json.accountId as string;
  const account = (role: Role) => cfg.users[role] ?? me;
  log(`Seeding as account ${me}`);

  for (const p of projects) {
    if ((await api('GET', `/rest/api/3/project/${p.key}`)).status === 200) { log(`Project ${p.key} exists`); continue; }
    const r = await api('POST', '/rest/api/3/project', {
      key: p.key, name: p.name, projectTypeKey: 'software', leadAccountId: me,
      projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
    });
    if (!ok(r.status)) throw new Error(`Could not create project ${p.key}: ${r.status} ${JSON.stringify(r.json)}`);
    log(`Created project ${p.key}`);
  }
  for (const p of projects) await api('POST', '/rest/api/3/version', { name: 'Product launch', project: p.key });

  // Confluence pages (optional)
  const pageUrl: Record<string, string> = {};
  if (cfg.confluenceSpace) {
    const space = await api('GET', `/wiki/api/v2/spaces?keys=${cfg.confluenceSpace}`);
    const spaceId = space.json?.results?.[0]?.id;
    if (!spaceId) warn(`Confluence space ${cfg.confluenceSpace} not found; skipping documents.`);
    else for (const d of docs) {
      const r = await api('POST', '/wiki/api/v2/pages', {
        spaceId, status: 'current', title: `Blackout demo: ${d.title}`,
        body: { representation: 'storage', value: `<p>${d.title} (demo page created by Blackout).</p>` },
      });
      if (!ok(r.status)) { warn(`Could not create page "${d.title}" (${r.status}).`); continue; }
      pageUrl[d.id] = `https://${cfg.site}/wiki${r.json._links?.webui ?? `/spaces/${cfg.confluenceSpace}/pages/${r.json.id}`}`;
      if (d.restricted) {
        const alex = account('alex');
        const users = [...new Set([alex, me])].map((accountId) => ({ type: 'known', accountId }));
        const rr = await api('PUT', `/wiki/rest/api/content/${r.json.id}/restriction`, [{ operation: 'read', restrictions: { user: users } }]);
        if (!ok(rr.status)) warn(`Could not restrict "${d.title}". Restrict it to Alex by hand so Sarah cannot open it.`);
      }
    }
  } else log('No SEED_CONFLUENCE_SPACE: skipping Confluence pages and document links.');

  // Issues
  const key: Record<string, string> = {};
  for (const is of issues) {
    const fields: Record<string, unknown> = {
      project: { key: is.project }, summary: is.summary, issuetype: { name: 'Task' }, labels: [LABEL],
      assignee: { accountId: account(is.assignee) },
      ...(is.launch ? { fixVersions: [{ name: 'Product launch' }] } : {}),
    };
    let r = await api('POST', '/rest/api/3/issue', { fields });
    if (!ok(r.status) && r.json?.errors?.assignee) {
      warn(`${is.assignee} cannot be assigned in ${is.project}; left unassigned (${is.id}).`);
      delete fields.assignee;
      r = await api('POST', '/rest/api/3/issue', { fields });
    }
    if (!ok(r.status)) throw new Error(`Could not create ${is.id}: ${r.status} ${JSON.stringify(r.json)}`);
    key[is.id] = r.json.key;
  }
  log(`Created ${issues.length} issues`);

  // "A blocks B". Jira's link direction is easy to get backwards, so the first link is verified
  // and flipped if needed.
  let flipped = false;
  const link = (blocker: string, blocked: string) => {
    const [inward, outward] = flipped ? [blocked, blocker] : [blocker, blocked];
    return api('POST', '/rest/api/3/issueLink', { type: { name: 'Blocks' }, inwardIssue: { key: inward }, outwardIssue: { key: outward } });
  };
  const pairs = issues.flatMap((is) => (is.blockedBy ?? []).map((b) => [key[b], key[is.id]] as const));
  for (const [n, [blocker, blocked]] of pairs.entries()) {
    const r = await link(blocker, blocked);
    if (!ok(r.status)) { warn(`Could not link ${blocker} blocks ${blocked} (${r.status}).`); continue; }
    if (n > 0) continue;
    const check = (await api('GET', `/rest/api/3/issue/${blocked}?fields=issuelinks`)).json;
    if (!blockedByLink(check, blocker)) {
      const wrong = check.fields.issuelinks[0];
      await api('DELETE', `/rest/api/3/issueLink/${wrong.id}`);
      flipped = true;
      await link(blocker, blocked);
      const again = (await api('GET', `/rest/api/3/issue/${blocked}?fields=issuelinks`)).json;
      if (!blockedByLink(again, blocker)) throw new Error('Link direction could not be verified; stopping.');
    }
  }
  log(`Created ${pairs.length} "blocks" links`);

  // Document links on the issues
  for (const is of issues) for (const d of is.docs ?? []) {
    if (!pageUrl[d]) continue;
    const title = docs.find((x) => x.id === d)!.title;
    const r = await api('POST', `/rest/api/3/issue/${key[is.id]}/remotelink`, { object: { url: pageUrl[d], title } });
    if (!ok(r.status)) warn(`Could not link "${title}" to ${key[is.id]}.`);
  }
  return { created: issues.length, warnings };
}

function realApi(site: string, email: string, token: string): Api {
  const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
  return async (method, path, body) => {
    const res = await fetch(`https://${site}${path}`, {
      method,
      headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text.slice(0, 200) }; }
    return { status: res.status, json };
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { SEED_SITE: site, SEED_EMAIL: email, SEED_API_TOKEN: token, SEED_USERS, SEED_CONFLUENCE_SPACE } = process.env;
  if (!site || !email || !token) {
    console.error('Set SEED_SITE, SEED_EMAIL and SEED_API_TOKEN (see the header of this file).');
    process.exit(1);
  }
  const users: Partial<Record<Role, string>> = {};
  for (const pair of (SEED_USERS ?? '').split(',').filter(Boolean)) {
    const [role, id] = pair.split('=');
    users[role as Role] = id;
  }
  seed(realApi(site, email, token), { site, users, confluenceSpace: SEED_CONFLUENCE_SPACE, log: console.log })
    .then((r) => console.log(`Done: ${r.created} issues, ${r.warnings.length} warnings.`))
    .catch((e) => { console.error(String(e.message ?? e)); process.exit(1); });
}
