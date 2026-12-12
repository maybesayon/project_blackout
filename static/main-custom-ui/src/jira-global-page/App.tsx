import { useMemo, useState } from 'react';
import { findSinglePointsOfFailure, resilienceScore } from '../../../../src/engine';
import { useModel } from '../hooks/useModel';
import { Dashboard } from '../views/Dashboard';
import { Graph } from '../views/Graph';
import { Lab } from '../views/Lab';
import '../theme.css';

const TABS = ['Dashboard', 'Graph', 'Lab', 'Recovery'] as const;

export default function App() {
  const { model, source, loadedAt, refresh } = useModel();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dashboard');
  const score = useMemo(() => resilienceScore(model), [model]);
  const spofs = useMemo(() => findSinglePointsOfFailure(model), [model]);

  return (
    <div className="app">
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
        <button className="tab" onClick={() => void refresh()} style={{ marginLeft: 'auto' }}>
          Refresh
        </button>
      </div>
      {tab === 'Dashboard' ? (
        <Dashboard model={model} score={score} spofs={spofs} loadedAt={loadedAt} source={source} />
      ) : tab === 'Graph' ? (
        <Graph model={model} />
      ) : tab === 'Lab' ? (
        <Lab model={model} />
      ) : (
        <div className="card muted">{tab} view is coming next.</div>
      )}
    </div>
  );
}
