// The fonts by weight: each declares its subsets with their unicode ranges, so a page downloads only
// the subsets its text uses (Latin for English).
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/nunito-sans/400.css';
import '@fontsource/nunito-sans/600.css';
import './ui/kit/tokens.css';
import './ui/kit/kit.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { useFlow } from './app/flow';
import { platform } from './platform/platform';
import { perfStats } from './rendering/perf/stats';
import { probeFrames, useProbe } from './rendering/probe/probe-store';

if (import.meta.env.DEV) {
  // The development handle e2e and agents drive (docs/systems/testing.md#the-dev-handle). It grows
  // with the run's session (card M0.C3).
  window.__game = {
    platform,
    flow: useFlow,
    /** The 3D renderer's probe (the title's or the game canvas's): its backend (`pending` until the first frame) and frames drawn. */
    renderer: () => ({ backend: useProbe.getState().backend, frames: probeFrames() }),
    /** The game canvas's numbers: frame time, draw calls, triangles, pixel ratio (rendering/perf/stats.ts). */
    perf: perfStats,
  };
}

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
