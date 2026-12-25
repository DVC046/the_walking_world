// The service worker (card M5.D1; docs/systems/client.md#offline). vite.config.ts's `ww-offline` builds it to /sw.js
// with the build's files and their version written before it. At install it caches every file of the build under a
// cache named after that version, and it answers from that cache first: once the game has loaded online it loads and
// plays offline. A new build installs beside the one running and waits; the page tells it to take over at the title
// (platform/offline.ts), never during a map. A classic worker (no imports): the build strips the `export {}`.
export {};

/** The build's files (`/index.html`, `/assets/…`, `/models/…`), written by the build. */
declare const PRECACHE: readonly string[];
/** A hash of the build's files: a new build, a new cache. */
declare const VERSION: string;

// What of the worker's scope this file uses (the client's TypeScript has the DOM's types, not the worker's).
interface ExtendableEvent {
  waitUntil(work: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface WorkerScope {
  addEventListener(type: 'install' | 'activate', listener: (event: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  skipWaiting(): Promise<void>;
  readonly clients: { claim(): Promise<void> };
  readonly location: Location;
}

const scope = self as unknown as WorkerScope;
const PREFIX = 'ww-';
const CACHE = `${PREFIX}${VERSION}`;
/** The message the page sends at a safe moment (platform/offline.ts `TAKE_OVER`: no import in a classic worker). */
const TAKE_OVER = 'ww:take-over';

scope.addEventListener('install', (event) => {
  // Checked with the server (`no-cache`): the files as this build has them, yet what the page just downloaded is not
  // downloaded again (a 304).
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'no-cache' })))),
  );
});

scope.addEventListener('activate', (event) => {
  // The versions before this one go; the first install takes the page that installed it at once.
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => scope.clients.claim()),
  );
});

scope.addEventListener('message', (event) => {
  if (event.data === TAKE_OVER) void scope.skipWaiting();
});

scope.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== scope.location.origin) return;
  event.respondWith(answer(request));
});

async function answer(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  // Every address of the page (`/`, `/?lang=qps`) is the build's one page.
  const page = request.mode === 'navigate';
  // `ignoreVary`: a server's `Vary: Origin` would otherwise miss a module script (sent with an Origin) cached without one.
  const hit = await cache.match(page ? '/index.html' : request, { ignoreSearch: page, ignoreVary: true });
  if (hit) return hit;
  // Not in the build's list: from the network, kept for the next time offline.
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') cache.put(request, response.clone()).catch(() => undefined); // full: the network next time too
  return response;
}
