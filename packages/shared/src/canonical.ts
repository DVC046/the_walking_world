// Canonical JSON and its hash (golden rule 4): what a site, a round state or a content version is
// fingerprinted with. Object keys are sorted, so two values that are equal as data give the same
// text on every engine; numbers must be safe integers, because nothing hashed may hold a fraction.
import { hashString } from './rng';

export type Canonical =
  | null
  | boolean
  | number
  | string
  | readonly Canonical[]
  | { readonly [key: string]: Canonical };

/** The value as JSON text with sorted keys and no whitespace. `undefined` properties are left out. */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new TypeError(`canonicalJson: ${value} is not a safe integer`);
    return String(value === 0 ? 0 : value); // no negative zero
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value))
    return `[${value.map((v) => canonicalJson(v === undefined ? null : v)).join(',')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  throw new TypeError(`canonicalJson: cannot encode a ${typeof value}`);
}

/**
 * A 64-bit fingerprint of a value's canonical JSON, as 16 hex characters: two FNV-1a passes with
 * different seeds. Not cryptographic: it detects difference, it does not resist forgery (the server
 * replays a round; it never trusts a hash).
 */
export function hashValue(value: unknown): string {
  const text = canonicalJson(value);
  const hex = (n: number) => n.toString(16).padStart(8, '0');
  return hex(hashString(text)) + hex(hashString(text, 0x9e3779b9));
}
