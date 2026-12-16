// The Society on the rail: the ziggurat at the timeline's season, log-scale fills.

import { useMemo } from 'react';
import { useViewer } from '../../StoreContext';
import { StepButton, Ziggurat } from './Pyramid';
import { pyramidSteps } from './steps';

export function RailPyramid() {
  const state = useViewer((s) => s.history[s.cursor]);
  const steps = useMemo(() => (state ? pyramidSteps(state, 'log') : []), [state]);
  return (
    <Ziggurat
      steps={steps}
      renderStep={(step, width) => (
        <StepButton key={step.color} step={step} className="h-4 text-[11.5px]" style={{ width }} />
      )}
    />
  );
}
