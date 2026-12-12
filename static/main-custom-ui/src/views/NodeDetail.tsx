import type { Model } from '../../../../src/shared/types';

const KIND: Record<string, string> = {
  owner: 'Owner',
  knowledge: 'Knowledge',
  approval: 'Approval',
  prerequisite: 'Prerequisite',
};

// Side panel: what a node needs, and which of those links are only inferred.
export function NodeDetail({ model, nodeId }: { model: Model; nodeId: string | null }) {
  const node = model.nodes.find((n) => n.id === nodeId);
  if (!node) return <div className="muted">Select a node to see what it depends on.</div>;
  const label = (id: string) => model.nodes.find((n) => n.id === id)?.label ?? id;
  const reqs = model.requirements.filter((r) => r.nodeId === node.id);

  return (
    <div>
      <strong>{node.label}</strong>
      <div className="muted">
        {node.type}
        {node.ref ? ` · ${node.ref}` : ''}
      </div>
      {reqs.length === 0 ? (
        <div className="muted">Needs nothing else.</div>
      ) : (
        <ul className="list">
          {reqs.map((r, i) => (
            <li key={i}>
              <span>
                {KIND[r.kind]}: {r.options.map(label).join(', ')}
              </span>{' '}
              <span className="badge">{r.confirmed ? 'confirmed' : 'inferred'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
