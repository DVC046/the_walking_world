// Shattered Ink (ADR 0026; docs/systems/client.md#shattered-ink): the brush layer over the kit. Its sheets and textures
// stay out of the first load (performance.md#the-first-load): they come once the title has drawn, or at once on a
// screen other than the title (a development page, a sample); until then every piece reads plainly. The textures are
// fetched and decoded first, then the sheets; `data-ink` on the root turns them on in one step (`ready`), or records
// that the page stays plain (`plain`: a texture or the sheet failed to load).
import { useFlow } from '../../../app/flow';
import { probeFrames, useProbe } from '../../../rendering/probe/probe-store';
import { INK_TEXTURES } from './textures';

/** Frames the title draws before the ink comes (its first frames are its heaviest). */
const AFTER_FRAMES = 3;
/** The ink comes after this long whatever the title does (no 3D, a slow phone). */
const AT_THE_LATEST_MS = 10_000;

let started = false;

/** Starts the brush layer's load at the right moment; once per page. */
export function paintInk(): void {
  if (started || typeof document === 'undefined') return;
  started = true;
  whenTitleHasDrawn(() => {
    load().then(
      () => {
        document.documentElement.dataset.ink = 'ready';
      },
      () => {
        document.documentElement.dataset.ink = 'plain';
      },
    );
  });
}

async function load(): Promise<void> {
  await Promise.all(INK_TEXTURES.map((name) => decoded(`/ink/${name}.webp`)));
  await import('./sheet');
}

function decoded(src: string): Promise<void> {
  const img = new Image();
  img.src = src;
  return img.decode();
}

/**
 * Calls `then` once: when the title has drawn a few frames (or found no 3D), when the page opens or moves on to
 * another screen, or after `AT_THE_LATEST_MS`; then when the page is next idle.
 */
function whenTitleHasDrawn(then: () => void): void {
  let done = false;
  const stops: (() => void)[] = [];
  const go = () => {
    if (done) return;
    done = true;
    for (const stop of stops) stop();
    idle(then);
  };
  if (useFlow.getState().screen !== 'title') {
    go();
    return;
  }
  stops.push(useFlow.subscribe((s) => (s.screen !== 'title' ? go() : undefined)));
  // The frames are counted outside the store (probe-store.ts): looked at four times a second.
  const poll = setInterval(() => {
    const backend = useProbe.getState().backend;
    if (backend === 'none' || (backend !== 'pending' && probeFrames() >= AFTER_FRAMES)) go();
  }, 250);
  const latest = setTimeout(go, AT_THE_LATEST_MS);
  stops.push(
    () => clearInterval(poll),
    () => clearTimeout(latest),
  );
}

function idle(then: () => void): void {
  if ('requestIdleCallback' in window) window.requestIdleCallback(then, { timeout: 2_000 });
  else setTimeout(then, 200);
}
