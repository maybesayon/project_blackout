import type { Model, NodeType, Result, Status } from '../../../../src/shared/types';

export interface FlowNodeData {
  label: string;
  type: NodeType;
  status?: Status;
  hasInferred: boolean; // true if any of the node's requirements is unconfirmed
}
export interface FlowNode {
  id: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}
export interface FlowEdge {
  id: string;
  source: string; // the option that supplies the requirement
  target: string; // the node that needs it
  data: { inferred: boolean; kind: string };
}

const STATUS_TEXT: Record<Status, string> = { ok: 'OK', blocked: 'Blocked', unverified: 'Unverified' };
const X_GAP = 220;
const Y_GAP = 110;

// Pure layout: sources (people, documents) on top, dependents in layers below.
// The status word is part of the label so colour is never the only signal.
export function toFlow(model: Model, result?: Result): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const reqsByNode = new Map<string, Model['requirements']>();
  for (const r of model.requirements) reqsByNode.set(r.nodeId, [...(reqsByNode.get(r.nodeId) ?? []), r]);

  // Depth = 1 + deepest option; the in-progress guard stops dependency cycles.
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const depthOf = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let d = 0;
    for (const r of reqsByNode.get(id) ?? []) for (const o of r.options) d = Math.max(d, depthOf(o) + 1);
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };

  const perLayer = new Map<number, number>();
  const nodes: FlowNode[] = model.nodes.map((n) => {
    const d = depthOf(n.id);
    const col = perLayer.get(d) ?? 0;
    perLayer.set(d, col + 1);
    const status = result?.status[n.id];
    return {
      id: n.id,
      position: { x: col * X_GAP, y: d * Y_GAP },
      data: {
        label: status ? `${n.label} · ${STATUS_TEXT[status]}` : n.label,
        type: n.type,
        status,
        hasInferred: (reqsByNode.get(n.id) ?? []).some((r) => !r.confirmed),
      },
    };
  });

  const edges: FlowEdge[] = model.requirements.flatMap((r) =>
    r.options.map((o) => ({
      id: `${o}->${r.nodeId}:${r.kind}`,
      source: o,
      target: r.nodeId,
      data: { inferred: !r.confirmed, kind: r.kind },
    })),
  );
  return { nodes, edges };
}
