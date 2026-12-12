import type { Model, NodeType, Spof } from '../shared/types';
import { propagate } from './simulate';

const CANDIDATES: NodeType[] = ['person', 'document', 'approval'];

// Disable each person, document and approval in turn and see what newly breaks.
export function singleFailureRuns(model: Model) {
  return model.nodes
    .filter((n) => CANDIDATES.includes(n.type))
    .map((n) => ({ nodeId: n.id, status: propagate(model, [n.id]).status }));
}

export function findSinglePointsOfFailure(model: Model): Spof[] {
  const baseline = propagate(model, []).status;
  return singleFailureRuns(model)
    .map(({ nodeId, status }) => {
      const newly = model.nodes.filter(
        (n) => n.id !== nodeId && status[n.id] === 'blocked' && baseline[n.id] !== 'blocked',
      );
      return {
        nodeId,
        newlyBlocked: newly.filter((n) => n.type === 'work' || n.type === 'approval').map((n) => n.id),
        milestonesHit: newly.filter((n) => n.type === 'milestone').map((n) => n.id),
      };
    })
    .filter((s) => s.newlyBlocked.length > 0 || s.milestonesHit.length > 0)
    .sort(
      (a, b) =>
        b.newlyBlocked.length - a.newlyBlocked.length || b.milestonesHit.length - a.milestonesHit.length,
    );
}
