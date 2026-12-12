import { useMemo, useState } from 'react';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { Model, NodeType, Result } from '../../../../src/shared/types';
import { toFlow } from '../lib/layout';
import { NodeDetail } from './NodeDetail';

const TYPES: NodeType[] = ['person', 'document', 'work', 'approval', 'milestone'];
const BORDER = { ok: '#22c55e', blocked: '#ef4444', unverified: '#f59e0b' } as const;

export function Graph({ model, result }: { model: Model; result?: Result }) {
  const [shown, setShown] = useState<Set<NodeType>>(new Set(TYPES));
  const [selected, setSelected] = useState<string | null>(null);
  const flow = useMemo(() => toFlow(model, result), [model, result]);

  const nodes = flow.nodes
    .filter((n) => shown.has(n.data.type))
    .map((n) => ({
      id: n.id,
      position: n.position,
      data: { label: n.data.label },
      style: {
        border: `2px solid ${n.data.status ? BORDER[n.data.status] : '#8b5cf6'}`,
        borderStyle: n.data.hasInferred ? 'dashed' : 'solid',
        borderRadius: 8,
        padding: 8,
        fontSize: 13,
        background: 'var(--panel)',
        color: 'var(--text)',
        width: 180,
      },
    }));
  const visible = new Set(nodes.map((n) => n.id));
  const edges = flow.edges
    .filter((e) => visible.has(e.source) && visible.has(e.target))
    .map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      style: { stroke: 'var(--muted)', strokeWidth: 1.5, strokeDasharray: e.data.inferred ? '5 4' : undefined },
    }));

  const toggle = (t: NodeType) =>
    setShown((s) => {
      const next = new Set(s);
      next.has(t) ? next.delete(t) : next.add(t);
      return next;
    });

  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <div style={{ flex: 1 }}>
        <div className="muted" style={{ marginBottom: 8 }}>
          {TYPES.map((t) => (
            <label key={t} style={{ marginRight: 12 }}>
              <input type="checkbox" checked={shown.has(t)} onChange={() => toggle(t)} /> {t}
            </label>
          ))}
          <span> Dashed = inferred, not yet confirmed.</span>
        </div>
        <div style={{ height: 520 }} className="card">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            colorMode="system"
            nodesDraggable={false}
            onNodeClick={(_, n) => setSelected(n.id)}
            onPaneClick={() => setSelected(null)}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      </div>
      <div className="card" style={{ width: 260, alignSelf: 'flex-start' }}>
        <NodeDetail model={model} nodeId={selected} />
      </div>
    </div>
  );
}
