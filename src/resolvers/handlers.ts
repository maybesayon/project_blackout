import { buildModel } from '../engine/graphBuilder';
import type { Fetcher } from '../integrations/fetcher';
import { fetchSnapshot } from '../integrations/jira';
import { checkAccess } from '../integrations/permissions';
import { isRef, refOf, type RequirementRef } from '../shared/requirementRef';
import type { AccessCheck, Model, Node, Requirement } from '../shared/types';
import { loadRequirements, saveRequirements, type Store } from '../storage/requirements';

export interface Deps {
  fetch: Fetcher; // acts as the person looking at the screen
  store: Store;
  now: () => string;
}

// A resolver call has 25 seconds, so lookups are bounded. Whatever is left over
// stays unnamed or unknown.
const MAX_PROJECTS = 50;
const MAX_PAGES = 100;
const MAX_CHECKS = 200;
const PARALLEL = 10;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]*$/;
const KINDS: Requirement['kind'][] = ['owner', 'knowledge', 'approval', 'prerequisite'];

async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += PARALLEL) {
    results.push(...(await Promise.all(items.slice(i, i + PARALLEL).map(work))));
  }
  return results;
}

async function projectKeys(fetch: Fetcher): Promise<string[]> {
  const response = await fetch(`/rest/api/3/project/search?maxResults=${MAX_PROJECTS}`);
  if (response.status !== 200) throw new Error(`Could not list projects: ${response.status}`);
  const keys: string[] = (await response.json()).values.map((p: any) => p.key);
  return keys.filter((key) => PROJECT_KEY.test(key));
}

// Titles are read as the viewer, so a page they cannot open is never named.
async function nameDocument(fetch: Fetcher, node: Node): Promise<void> {
  try {
    const response = await fetch(`/wiki/api/v2/pages/${node.ref}`);
    if (response.status === 403 || response.status === 404) node.label = 'restricted';
    else if (response.status === 200) node.label = (await response.json()).title || node.label;
  } catch {
    // Keep the page number.
  }
}

// Every (owner or backup, document the work needs) pair.
function pairsToCheck(model: Model): [string, Node][] {
  const byId = new Map(model.nodes.map((n) => [n.id, n]));
  const pairs = new Map<string, [string, Node]>();
  for (const owner of model.requirements.filter((r) => r.kind === 'owner')) {
    for (const need of model.requirements.filter((r) => r.kind === 'knowledge' && r.nodeId === owner.nodeId)) {
      for (const person of owner.options) {
        for (const id of need.options) {
          const document = byId.get(id);
          if (document?.ref) pairs.set(JSON.stringify([person, id]), [person, document]);
        }
      }
    }
  }
  return [...pairs.values()];
}

function parseRequirement(input: any): Requirement {
  const isId = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 255;
  const valid =
    input &&
    isId(input.nodeId) &&
    KINDS.includes(input.kind) &&
    Array.isArray(input.options) &&
    input.options.length > 0 &&
    input.options.length <= 50 &&
    input.options.every(isId) &&
    !input.virtual; // a virtual fix is never stored as real
  if (!valid) throw new Error('Not a valid requirement');
  return { nodeId: input.nodeId, kind: input.kind, options: [...input.options], source: 'user', confirmed: true };
}

// Prefer "Task"; otherwise the project's first ordinary (non-sub-task) type. If the
// project's types cannot be read, "Task" is tried and Jira has the final say.
async function issueTypeFor(fetch: Fetcher, projectKey: string): Promise<string> {
  const response = await fetch(`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  if (response.status !== 200) return 'Task';
  const types: { name: string; subtask?: boolean }[] = ((await response.json()).issueTypes ?? []).filter((t: any) => !t.subtask);
  if (types.some((t) => t.name === 'Task')) return 'Task';
  if (types.length === 0) throw new Error(`No issue type in ${projectKey} can be created here`);
  return types[0].name;
}

// Plain text as Jira's document format, one paragraph per line.
const toDocument = (text: string) => ({
  type: 'doc',
  version: 1,
  content: text.split('\n').map((line) => ({
    type: 'paragraph',
    ...(line ? { content: [{ type: 'text', text: line }] } : {}),
  })),
});

export function createHandlers({ fetch, store, now }: Deps) {
  return {
    async getModel(): Promise<Model> {
      const snapshot = await fetchSnapshot(fetch, await projectKeys(fetch));
      const model = buildModel(snapshot, await loadRequirements(store), []);
      await inBatches(
        model.nodes.filter((n) => n.type === 'document' && n.ref).slice(0, MAX_PAGES),
        (node) => nameDocument(fetch, node),
      );
      model.access = await inBatches(
        pairsToCheck(model).slice(0, MAX_CHECKS),
        async ([personId, document]): Promise<AccessCheck> => ({
          personId,
          documentId: document.id,
          access: await checkAccess(fetch, personId, { kind: 'confluence', id: document.ref! }, (reason) =>
            console.warn(`Blackout: ${reason}`),
          ),
          checkedAt: now(),
        }),
      );
      return model;
    },

    async saveRequirement(input: unknown): Promise<void> {
      const requirement = parseRequirement(input);
      const list = await loadRequirements(store);
      const at = list.findIndex((r) => isRef(r, refOf(requirement)));
      if (at < 0) list.push(requirement);
      else list[at] = requirement;
      await saveRequirements(store, list);
    },

    async removeRequirement(ref: RequirementRef): Promise<void> {
      const list = await loadRequirements(store);
      await saveRequirements(store, list.filter((r) => !isRef(r, ref)));
    },

    async createRemediationIssue(input: any): Promise<{ key: string }> {
      if (input?.confirmed !== true) throw new Error('The user must confirm before an issue is created');
      const { projectKey, summary, description } = input;
      if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) throw new Error('Not a project key');
      if (typeof summary !== 'string' || !summary.trim()) throw new Error('The issue needs a summary');
      const issuetype = { name: await issueTypeFor(fetch, projectKey) };
      const response = await fetch('/rest/api/3/issue', {
        method: 'POST',
        body: JSON.stringify({
          fields: {
            project: { key: projectKey },
            summary: summary.slice(0, 255),
            description: toDocument(String(description ?? '')),
            issuetype,
          },
        }),
      });
      if (response.status !== 201) throw new Error(`Jira did not create the issue: ${response.status}`);
      return { key: (await response.json()).key };
    },
  };
}
