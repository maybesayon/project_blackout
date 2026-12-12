import type { Snapshot } from '../engine/graphBuilder';
import type { Fetcher } from './fetcher';

const PAGE_SIZE = 50;
const MAX_ISSUES = 200;
const PARALLEL = 10;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]*$/;

// Anything but success throws: a partly read site would look safer than it is.
async function read(fetch: Fetcher, path: string, body?: object): Promise<any> {
  const response = await fetch(path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined);
  if (response.status !== 200) throw new Error(`Jira request failed with status ${response.status}: ${path}`);
  return response.json();
}

// The page id, if the link points at a Confluence page on this site.
function pageId(url: string, site: string): string | null {
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.origin !== site || !link.pathname.startsWith('/wiki/')) return null;
  return link.pathname.match(/\/pages\/(\d+)/)?.[1] ?? link.searchParams.get('pageId');
}

export async function fetchSnapshot(fetch: Fetcher, projectKeys: string[]): Promise<Snapshot> {
  const snapshot = { issues: [] as Snapshot['issues'], people: [] as Snapshot['people'], done: [] as string[], truncated: false };
  if (projectKeys.length === 0) return snapshot;
  const bad = projectKeys.find((key) => !PROJECT_KEY.test(key));
  if (bad !== undefined) throw new Error(`Not a project key: ${bad}`);

  const jql = `project in (${projectKeys.map((k) => `"${k}"`).join(',')}) AND statusCategory != Done ORDER BY key ASC`;
  const found: any[] = [];
  let nextPageToken: string | undefined;
  do {
    const page = await read(fetch, '/rest/api/3/search/jql', {
      jql,
      maxResults: PAGE_SIZE,
      fields: ['summary', 'assignee', 'issuelinks', 'fixVersions'],
      nextPageToken,
    });
    found.push(...page.issues);
    nextPageToken = page.isLast ? undefined : page.nextPageToken;
  } while (nextPageToken && found.length < MAX_ISSUES);
  snapshot.truncated = found.length > MAX_ISSUES || nextPageToken !== undefined;

  const site = new URL((await read(fetch, '/rest/api/3/serverInfo')).baseUrl).origin;
  const people = new Map<string, string>();
  const done = new Set<string>();

  const toIssue = async ({ key, fields }: any): Promise<Snapshot['issues'][number]> => {
    if (fields.assignee) people.set(fields.assignee.accountId, fields.assignee.displayName);
    const blockedBy: string[] = [];
    for (const link of fields.issuelinks ?? []) {
      const blocker = link.inwardIssue;
      if (!blocker || link.type?.inward?.toLowerCase() !== 'is blocked by') continue;
      if (blocker.fields?.status?.statusCategory?.key === 'done') done.add(blocker.key);
      else blockedBy.push(blocker.key);
    }
    const links: any[] = await read(fetch, `/rest/api/3/issue/${encodeURIComponent(key)}/remotelink`);
    const pages = links.map((l) => pageId(l.object?.url ?? '', site)).filter((id): id is string => id !== null);
    return {
      key,
      summary: fields.summary,
      assigneeId: fields.assignee?.accountId ?? null,
      blockedBy,
      confluencePageIds: [...new Set(pages)],
      fixVersions: (fields.fixVersions ?? []).map((v: any) => v.name),
    };
  };

  const kept = found.slice(0, MAX_ISSUES);
  for (let i = 0; i < kept.length; i += PARALLEL) {
    snapshot.issues.push(...(await Promise.all(kept.slice(i, i + PARALLEL).map(toIssue))));
  }
  snapshot.people = [...people].map(([id, name]) => ({ id, name }));
  snapshot.done = [...done];
  return snapshot;
}
