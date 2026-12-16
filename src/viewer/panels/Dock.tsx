// The dock under the view: the Chronicle and Why panels (viewer.md § Chronicle and Why).

import { ChroniclePanel } from './chronicle/ChroniclePanel';
import { WhyPanel } from './chronicle/WhyPanel';

export function Dock() {
  return (
    <div className="col-span-full grid min-h-0 grid-cols-2 gap-1.5">
      <ChroniclePanel />
      <WhyPanel />
    </div>
  );
}
