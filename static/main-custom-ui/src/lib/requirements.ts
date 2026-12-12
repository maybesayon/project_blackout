import type { Model, Requirement } from '../../../../src/shared/types';

type Kind = Requirement['kind'];

// Builds the requirement a user is confirming: the existing one plus the new
// option (no duplicates), or a fresh one. Always marked as user-confirmed.
export function addOption(model: Model, nodeId: string, kind: Kind, optionId: string): Requirement {
  const existing = model.requirements.find((r) => r.nodeId === nodeId && r.kind === kind);
  const options = existing ? [...existing.options] : [];
  if (!options.includes(optionId)) options.push(optionId);
  return { nodeId, kind, options, source: 'user', confirmed: true };
}

// Returns a copy with the requirement for (nodeId, kind) replaced or added.
export function upsertRequirement(model: Model, req: Requirement): Model {
  const rest = model.requirements.filter((r) => !(r.nodeId === req.nodeId && r.kind === req.kind));
  const at = model.requirements.findIndex((r) => r.nodeId === req.nodeId && r.kind === req.kind);
  const requirements = [...rest];
  requirements.splice(at < 0 ? requirements.length : at, 0, req);
  return { ...model, requirements };
}

export function removeRequirement(model: Model, key: { nodeId: string; kind: Kind }): Model {
  return { ...model, requirements: model.requirements.filter((r) => !(r.nodeId === key.nodeId && r.kind === key.kind)) };
}
