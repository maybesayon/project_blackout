import type { Fix, Model } from '../../../../src/shared/types';

const labelOf = (model: Model, id: string) => model.nodes.find((n) => n.id === id)?.label ?? id;

// One plain-words line per virtual fix, reused on screen and in the Jira issue.
export function describeFix(model: Model, fix: Fix): string {
  const l = (id: string) => labelOf(model, id);
  if (fix.type === 'grantAccess') return `Request access for ${l(fix.personId)} to ${l(fix.documentId)}`;
  if (fix.type === 'addBackup') return `Designate ${l(fix.personId)} as a backup owner for ${l(fix.nodeId)}`;
  return `Establish ${l(fix.personId)} as an alternative approver for ${l(fix.nodeId)}`;
}

export function issueText(model: Model, fixes: Fix[], unavailable: string[]) {
  const n = fixes.length;
  const summary = `Blackout: ${n} action${n === 1 ? '' : 's'} to improve resilience`;
  const description = [
    `Scenario tested: If ${unavailable.map((id) => labelOf(model, id)).join(' and ')} is unavailable.`,
    '',
    'Recommended actions:',
    ...fixes.map((f) => `- ${describeFix(model, f)}`),
    '',
    'These results come from a model of Jira and Confluence data. They are modeled, not verified: rerun Blackout after the actions are done.',
  ].join('\n');
  return { summary, description };
}
