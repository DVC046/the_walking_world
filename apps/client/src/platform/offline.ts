// The service worker's page side (card M5.D1; docs/systems/client.md#offline): a production build on the web registers
// /sw.js (platform/sw.ts), which keeps the build for offline play. A new version, once installed, waits; it takes over
// at a safe moment, the title (now or when the flow next comes back to it), and the page reloads on it. Never during a
// map, a rest or a result. The shells (ADR 0009) serve their files from the device: no worker there.
import { useFlow } from '../app/flow';
import { platform } from './platform';

/** The message that tells a waiting worker to take over (platform/sw.ts). */
export const TAKE_OVER = 'ww:take-over';

/** Where a waiting version may take over: the title only. */
export const safeToUpdate = (screen: string): boolean => screen === 'title';

/** How often a long visit asks for a new version (also each time the page comes back to the foreground). */
const LOOK_EVERY = 60 * 60_000;

export function serveOffline(): void {
  if (!import.meta.env.PROD || platform !== 'web' || !('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  let taking = false;
  let waiting: ServiceWorker | null = null;
  // The worker that took over at the title: the page reloads on its files. (The first install's own claim changes
  // the controller too; that one keeps the page.)
  workers.addEventListener('controllerchange', () => {
    if (taking) location.reload();
  });
  const takeOver = (worker: ServiceWorker) => {
    if (waiting === worker) return;
    waiting = worker;
    const go = () => {
      taking = true;
      worker.postMessage(TAKE_OVER);
    };
    if (safeToUpdate(useFlow.getState().screen)) return go();
    const stop = useFlow.subscribe((state) => {
      if (!safeToUpdate(state.screen)) return;
      stop();
      go();
    });
  };

  workers
    .register('/sw.js')
    .then((registration) => {
      // A version waits only when another controls the page: the first install has nothing to replace.
      const ready = () => {
        if (registration.waiting && workers.controller) takeOver(registration.waiting);
      };
      ready();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') ready();
        });
      });
      const look = () => void registration.update().catch(() => undefined); // offline: next time
      setInterval(look, LOOK_EVERY);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') look();
      });
    })
    .catch(() => undefined); // no worker (a private window, a refusal): the game plays online as before
}
