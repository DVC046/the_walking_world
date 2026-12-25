// The playtest numbers (card M5.D3, docs/systems/settings.md#playtest-numbers): off by default; when the player turns
// them on and the build names an address (`VITE_METRICS_URL`), each map played sends one anonymous summary there
// (`MapMetrics`, packages/shared/src/schemas/metrics.ts): a random id per install, the measures of
// docs/game/16-design-guidance.md#what-we-measure, a fallen map's replay. No address: no meter, nothing measured or sent.
// What a map counted: platform/meter.ts. This file holds the address, the sending and the install's id (no game-core).
import { MapMetrics } from '@ww/shared/schemas';

/** Where the numbers go: the build's `VITE_METRICS_URL`, or nothing. */
export function metricsAddress(): string | null {
  return import.meta.env.VITE_METRICS_URL?.trim() || null;
}

export interface SendOptions {
  /** The player's opt-in (`settings.metrics`). */
  readonly enabled: boolean;
  /** `metricsAddress()`. */
  readonly url: string | null | undefined;
  readonly fetch?: typeof fetch;
}

/** Bodies under this go with `keepalive` (the browser's limit is 64 KiB): they outlive a closing tab. */
const KEEPALIVE_BYTES = 60_000;

/**
 * Sends one summary: only when opted in, an address is set and the summary matches its schema. Returns whether it
 * went; a network failure is swallowed (the numbers are a courtesy, never in the player's way).
 */
export function sendMetrics(
  payload: MapMetrics,
  { enabled, url, fetch: send = fetch }: SendOptions,
): boolean {
  if (!enabled || !url) return false;
  // A replay the schema refuses (a start it does not know) is left out rather than the whole summary.
  let parsed = MapMetrics.safeParse(payload);
  if (!parsed.success && payload.replay) {
    const { replay: _, ...rest } = payload;
    parsed = MapMetrics.safeParse(rest);
  }
  if (!parsed.success) return false;
  const body = JSON.stringify(parsed.data);
  send(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: body.length < KEEPALIVE_BYTES,
  }).catch(() => {});
  return true;
}

const ID_KEY = 'ww.metrics.id';
let visitId: string | null = null;

function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** The install's random id, made once and kept on the device; without storage, one for this visit. */
export function installId(): string {
  try {
    const kept = localStorage.getItem(ID_KEY);
    if (kept && /^[0-9a-f-]{16,36}$/.test(kept)) return kept;
    const made = randomId();
    localStorage.setItem(ID_KEY, made);
    return made;
  } catch {
    visitId ??= randomId();
    return visitId;
  }
}
