import type { Model, Score, Spof } from '../../../../src/shared/types';

interface Props {
  model: Model;
  score: Score;
  spofs: Spof[];
  loadedAt: string;
  source: 'forge' | 'demo';
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Pure view: all numbers come from props, so it can be tested without the engine.
export function Dashboard({ model, score, spofs, loadedAt, source }: Props) {
  const byId = new Map(model.nodes.map((n) => [n.id, n]));
  const label = (id: string) => byId.get(id)?.label ?? id;
  const workCount = (s: Spof) => s.newlyBlocked.filter((id) => byId.get(id)?.type === 'work').length;
  const part = (v: number | null) => (v === null ? 'n/a' : Math.round(v));

  return (
    <div>
      {model.truncated && (
        <div role="alert" className="card" style={{ color: 'var(--fail)' }}>
          Not every work item was read, so this score may look safer than it is.
        </div>
      )}
      <div className="card">
        <div className="muted">Modeled resilience score</div>
        {score.score === null ? (
          <div className="big">Not enough evidence</div>
        ) : (
          <div>
            <span className="big">{Math.round(score.score)}</span> <span className="muted">/ 100</span>
          </div>
        )}
        <div className="parts muted">
          <span>Continuity {part(score.parts.C)}</span>
          <span>Backups {part(score.parts.B)}</span>
          <span>Knowledge {part(score.parts.K)}</span>
          <span>Approvals {part(score.parts.A)}</span>
        </div>
        <div className="muted">{score.unknownChecks} unknown access checks</div>
        <div className="muted">
          Loaded {new Date(loadedAt).toLocaleString()} <span className="badge">{source === 'demo' ? 'Demo data' : 'Live Jira data'}</span>
        </div>
      </div>
      <div className="card">
        <strong>Top single points of failure</strong>
        {spofs.length === 0 ? (
          <div className="muted">No single points of failure found.</div>
        ) : (
          <ul className="list">
            {spofs.slice(0, 5).map((s) => (
              <li key={s.nodeId}>
                <span>{label(s.nodeId)}</span>{' '}
                <span className="muted">
                  {plural(workCount(s), 'work item')} · {plural(s.milestonesHit.length, 'milestone')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
