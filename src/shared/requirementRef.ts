import type { Requirement } from './types';

// A node can have several requirements of the same kind (two blockers, two documents),
// so a requirement is identified by node + kind + its primary (first) option.
// Adding alternatives to a requirement never changes its identity.
export interface RequirementRef {
  nodeId: string;
  kind: Requirement['kind'];
  primary: string;
}

export const refOf = (r: Requirement): RequirementRef => ({ nodeId: r.nodeId, kind: r.kind, primary: r.options[0] ?? '' });

export const isRef = (r: Requirement, ref: RequirementRef): boolean =>
  r.nodeId === ref.nodeId && r.kind === ref.kind && (r.options[0] ?? '') === ref.primary;
