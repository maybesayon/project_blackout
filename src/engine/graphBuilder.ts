import { isRef, refOf } from '../shared/requirementRef';
import type { AccessCheck, Model, Node, NodeType, Requirement } from '../shared/types';

export interface Snapshot {
  issues: {
    key: string;
    summary: string;
    assigneeId: string | null;
    blockedBy: string[];
    confluencePageIds: string[];
    fixVersions: string[];
  }[];
  people: { id: string; name: string }[];
  done?: string[]; // finished issues that others are still linked to
  truncated?: boolean; // there were more issues than were read
}

// A node has one owner and one approval requirement. It can have several
// prerequisites and documents, all needed, so those are matched by refOf.
const SINGLE: Requirement['kind'][] = ['owner', 'approval'];
const OPTION_TYPE: Record<Requirement['kind'], NodeType> = {
  owner: 'person',
  approval: 'person',
  knowledge: 'document',
  prerequisite: 'work',
};

const projectOf = (key: string) => key.slice(0, key.lastIndexOf('-'));

export function buildModel(snapshot: Snapshot, confirmed: Requirement[], access: AccessCheck[]): Model {
  const nodes = new Map<string, Node>();
  const add = (node: Node) => {
    if (!nodes.has(node.id)) nodes.set(node.id, node);
  };
  const names = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const addPerson = (id: string, source: Node['source']) =>
    add({ id, type: 'person', label: names.get(id) ?? id, source });
  const addPage = (pageId: string, source: Node['source']) => {
    const id = `page:${pageId}`;
    // The title is not taken from Jira: it may belong to a page the viewer cannot open.
    add({ id, type: 'document', label: `Confluence page ${pageId}`, ref: pageId, source });
    return id;
  };

  let imported: Requirement[] = [];
  const need = (nodeId: string, kind: Requirement['kind'], option: string) =>
    imported.push({ nodeId, kind, options: [option], source: 'jira', confirmed: false });

  const versions = new Map<string, { project: string; name: string; keys: string[] }>();
  for (const issue of snapshot.issues) {
    add({ id: issue.key, type: 'work', label: issue.summary, ref: issue.key, source: 'jira' });
    if (issue.assigneeId) {
      addPerson(issue.assigneeId, 'jira');
      need(issue.key, 'owner', issue.assigneeId);
    }
    for (const blocker of new Set(issue.blockedBy)) need(issue.key, 'prerequisite', blocker);
    for (const pageId of new Set(issue.confluencePageIds)) need(issue.key, 'knowledge', addPage(pageId, 'confluence'));
    for (const name of new Set(issue.fixVersions)) {
      const project = projectOf(issue.key);
      const id = `milestone:${project}:${name}`;
      const version = versions.get(id) ?? { project, name, keys: [] };
      version.keys.push(issue.key);
      versions.set(id, version);
    }
  }
  for (const [id, { project, name, keys }] of versions) {
    const shared = [...versions.values()].filter((v) => v.name === name).length > 1;
    add({ id, type: 'milestone', label: shared ? `${name} (${project})` : name, source: 'jira' });
    for (const key of keys) need(id, 'prerequisite', key);
  }

  const kept = confirmed.filter((r) => nodes.has(r.nodeId));
  imported = imported.filter(
    (r) =>
      !kept.some((c) =>
        SINGLE.includes(r.kind) ? c.nodeId === r.nodeId && c.kind === r.kind : isRef(r, refOf(c)),
      ),
  );

  // Once someone says who approves an issue, it is an approval: its approvers,
  // not its assignee, decide whether it can proceed.
  const approvals = new Set(kept.filter((r) => r.kind === 'approval').map((r) => r.nodeId));
  for (const id of approvals) {
    const node = nodes.get(id)!;
    if (node.type === 'work') nodes.set(id, { ...node, type: 'approval' });
  }
  imported = imported.filter((r) => r.kind !== 'owner' || !approvals.has(r.nodeId));

  // Add nodes for people and pages only the user mentioned. A missing
  // prerequisite stays missing, which the engine reports as unverified.
  for (const r of kept) {
    for (const option of r.options) {
      if (OPTION_TYPE[r.kind] === 'person') addPerson(option, names.has(option) ? 'jira' : 'user');
      if (r.kind === 'knowledge' && option.startsWith('page:')) addPage(option.slice('page:'.length), 'user');
    }
  }

  const done = new Set(snapshot.done);
  const requirements = [...imported, ...kept].filter(
    (r) => r.kind !== 'prerequisite' || !r.options.some((o) => done.has(o)),
  );

  return { nodes: [...nodes.values()], requirements, access, ...(snapshot.truncated ? { truncated: true } : {}) };
}
