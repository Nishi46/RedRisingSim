// The dock under the view: the Chronicle and Why panels (viewer.md § Chronicle and Why).

import { ChroniclePanel } from './chronicle/ChroniclePanel';
import { WhyPanel } from './chronicle/WhyPanel';

export function Dock() {
  return (
    <div className="grid min-h-0 gap-1.5 [grid-area:dock] max-lg:grid-rows-[16rem_12rem] lg:grid-cols-2">
      <ChroniclePanel />
      <WhyPanel />
    </div>
  );
}
