// The Shattered Ink layer (ADR 0026; docs/systems/client.md#shattered-ink): its textures, its sheets and the list the
// client preloads stay in step, within their budget, and the sheets paint nothing until the textures are in.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOT } from './paths.ts';

const INK = join(ROOT, 'apps/client/src/ui/kit/ink');
const PUBLIC = join(ROOT, 'apps/client/public/ink');
const listed = readFileSync(join(INK, 'textures.ts'), 'utf8');
const TEXTURES = [...(listed.match(/INK_TEXTURES = \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([a-z-]+)'/g)].map(
  (m) => m[1],
);
const BUDGET = Number((listed.match(/INK_BUDGET_BYTES = ([\d_]+)/)?.[1] ?? '0').replaceAll('_', ''));
const SHEETS = readdirSync(INK)
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(join(INK, f), 'utf8'));
const FILES = readdirSync(PUBLIC).filter((f) => f.endsWith('.webp'));

describe('the Shattered Ink layer', () => {
  it('has the files `pnpm ink` wrote, each listed, each used by a sheet, each a sheet uses listed', () => {
    const used = new Set(
      SHEETS.flatMap((s) => [...s.matchAll(/url\(\/ink\/([a-z-]+)\.webp\)/g)].map((m) => m[1])),
    );
    expect(TEXTURES.length).toBeGreaterThan(5);
    expect(FILES.map((f) => f.replace('.webp', '')).sort()).toEqual([...TEXTURES].sort());
    expect([...used].sort()).toEqual([...TEXTURES].sort());
  });

  it('keeps its textures within their budget', () => {
    const bytes = FILES.reduce((n, f) => n + statSync(join(PUBLIC, f)).size, 0);
    expect(BUDGET).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(BUDGET);
  });

  it('paints only under `:root[data-ink]`, so the plain kit stands until the textures are in', () => {
    const selectors = SHEETS.flatMap((s) =>
      s
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('}')
        .map((rule) => rule.split('{')[0]?.trim() ?? '')
        .filter(Boolean)
        .flatMap((rule) => rule.split(/,(?![^(]*\))/).map((s) => s.trim())),
    );
    expect(selectors.length).toBeGreaterThan(50);
    expect(selectors.filter((s) => !s.startsWith(':root[data-ink]'))).toEqual([]);
  });
});
