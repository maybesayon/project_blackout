import { useState } from 'react';
import { simulate } from '../../../../src/engine';
import type { Model, Result } from '../../../../src/shared/types';
import { Graph } from './Graph';
import { LabPanel } from './LabPanel';

// Simulation Lab: controls and results on the left, the coloured graph below.
export function Lab({ model }: { model: Model }) {
  const [result, setResult] = useState<Result | undefined>();
  return (
    <div>
      <LabPanel model={model} result={result} onRun={(unavailable) => setResult(simulate(model, unavailable))} />
      <Graph model={model} result={result} />
    </div>
  );
}
