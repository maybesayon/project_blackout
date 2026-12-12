import type { Access } from '../shared/types';
import type { Fetcher } from './fetcher';

export type { Fetcher };

export interface Target {
  kind: 'jira' | 'confluence';
  id: string; // Confluence page id, or Jira issue id or key
}

const ID: Record<Target['kind'], RegExp> = {
  confluence: /^\d+$/,
  jira: /^(\d+|[A-Z][A-Z0-9_]*-\d+)$/,
};

// Both checks need an admin caller when asking about someone else. Without one
// the answer is a 403, which is reported as unknown.
async function read(fetch: Fetcher, path: string, body?: object): Promise<any> {
  const response = await fetch(path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined);
  if (response.status !== 200) throw new Error(`Status ${response.status}`);
  return response.json();
}

async function confluence(fetch: Fetcher, accountId: string, pageId: string): Promise<Access> {
  const result = await read(fetch, `/wiki/rest/api/content/${pageId}/permission/check`, {
    subject: { type: 'user', identifier: accountId },
    operation: 'read',
  });
  if (result?.hasPermission === true) return 'yes';
  if (result?.hasPermission === false) return 'no';
  return 'unknown';
}

async function jira(fetch: Fetcher, accountId: string, issue: string): Promise<Access> {
  // Jira silently ignores ids it does not know, so make sure the issue exists
  // before reading its absence from the answer as "no".
  const id = Number((await read(fetch, `/rest/api/3/issue/${issue}?fields=id`))?.id);
  if (!Number.isInteger(id)) return 'unknown';
  const result = await read(fetch, '/rest/api/3/permissions/check', {
    accountId,
    projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [id] }],
  });
  const granted = result?.projectPermissions?.find((p: any) => p.permission === 'BROWSE_PROJECTS');
  if (!Array.isArray(granted?.issues)) return 'unknown';
  return granted.issues.includes(id) ? 'yes' : 'no';
}

// Can this person open the page or issue? Only a clear answer counts: any
// failure is "unknown", never "no".
export async function checkAccess(fetch: Fetcher, accountId: string, target: Target): Promise<Access> {
  if (!accountId || !ID[target.kind].test(target.id)) return 'unknown';
  try {
    return await (target.kind === 'jira' ? jira : confluence)(fetch, accountId, target.id);
  } catch {
    return 'unknown';
  }
}
