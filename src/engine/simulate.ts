import type { Access, Model, Requirement, Result, Status } from '../shared/types';

const RANK: Record<Status, number> = { ok: 0, unverified: 1, blocked: 2 };
const worst = (a: Status, b: Status): Status => (RANK[a] >= RANK[b] ? a : b);
const best = (a: Status, b: Status): Status => (RANK[a] <= RANK[b] ? a : b);

const pair = (personId: string, documentId: string) => JSON.stringify([personId, documentId]);

export function simulate(model: Model, unavailable: string[]): Result {
  const { status, causesOf } = propagate(model, unavailable);
  const cause: Result['cause'] = {};
  for (const n of model.nodes) if (status[n.id] !== 'ok') cause[n.id] = causesOf(n.id);
  return { status, cause };
}

// Statuses without causes, for callers that run many simulations. Causes are
// traced only when asked for.
export function propagate(model: Model, unavailable: string[]) {
  const known = new Set(model.nodes.map((n) => n.id));
  const down = new Set(unavailable.filter((id) => known.has(id)));
  const access = new Map(model.access.map((a) => [pair(a.personId, a.documentId), a.access]));

  const requirementsOf = new Map<string, Requirement[]>();
  const dependents = new Map<string, Set<string>>();
  for (const r of model.requirements) {
    if (!known.has(r.nodeId)) continue;
    const list = requirementsOf.get(r.nodeId);
    if (list) list.push(r);
    else requirementsOf.set(r.nodeId, [r]);
    for (const o of r.options) {
      const set = dependents.get(o);
      if (set) set.add(r.nodeId);
      else dependents.set(o, new Set([r.nodeId]));
    }
  }

  const status: Result['status'] = {};
  for (const n of model.nodes) status[n.id] = down.has(n.id) ? 'blocked' : 'ok';
  // A referenced node that is not in the model can never be assumed fine.
  const statusOf = (id: string): Status => status[id] ?? 'unverified';

  const knowledgeOf = (workId: string) =>
    (requirementsOf.get(workId) ?? []).filter((r) => r.kind === 'knowledge');

  // A missing check is unknown: never a yes and never a no.
  const accessStatus: Record<Access, Status> = { yes: 'ok', no: 'blocked', unknown: 'unverified' };
  const documentFor = (personId: string, documentId: string): Status =>
    worst(statusOf(documentId), accessStatus[access.get(pair(personId, documentId)) ?? 'unknown']);

  // How well one option can fill one requirement. An owner must also be able to
  // open every document the work needs.
  const optionStatus = (r: Requirement, option: string): Status => {
    let result = statusOf(option);
    if (r.kind !== 'owner') return result;
    for (const k of knowledgeOf(r.nodeId)) {
      result = worst(
        result,
        k.options.reduce<Status>((s, doc) => best(s, documentFor(option, doc)), 'blocked'),
      );
    }
    return result;
  };

  const requirementStatus = (r: Requirement): Status =>
    r.options.reduce<Status>((s, o) => best(s, optionStatus(r, o)), 'blocked');

  // Statuses only get worse, so the queue drains even when there are cycles.
  const queue = [...requirementsOf.keys()];
  const queued = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    queued.delete(id);
    if (down.has(id)) continue;
    const next = requirementsOf.get(id)!.reduce<Status>((s, r) => worst(s, requirementStatus(r)), 'ok');
    if (RANK[next] <= RANK[status[id]]) continue;
    status[id] = next;
    for (const d of dependents.get(id) ?? []) {
      if (queued.has(d)) continue;
      queued.add(d);
      queue.push(d);
    }
  }

  // Trace each failure back to the lost people, documents and access gaps.
  const causesOf = (start: string): string[] => {
    const causes = new Set<string>();
    const seen = new Set<string>();
    const stack = [start];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (down.has(id) || !known.has(id)) {
        causes.add(id);
        continue;
      }
      for (const r of requirementsOf.get(id) ?? []) {
        if (requirementStatus(r) !== status[id]) continue;
        for (const option of r.options) {
          if (statusOf(option) !== 'ok') {
            stack.push(option);
          } else if (optionStatus(r, option) !== 'ok') {
            causes.add(option);
            for (const k of knowledgeOf(id)) {
              for (const doc of k.options) if (documentFor(option, doc) !== 'ok') causes.add(doc);
            }
          }
        }
      }
    }
    return [...causes];
  };

  return { status, causesOf };
}
