// Rules no linter covers (golden rules 3, 4, 9 and the session split; docs/project/workflow.md).
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOT, walk } from './paths.ts';

const code = (n: string) => /\.(ts|tsx)$/.test(n) && !/\.d\.ts$/.test(n);
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const HEADLESS = [...walk('packages', code), ...walk('tools/assetkit', code)];

/** Files allowed over 800 lines, each with its reason. Prefer a split. */
const LONG_FILES: Record<string, string> = {};

describe('source rules', () => {
  it('no Math.random in packages or assetkit (use Rng forks)', () => {
    const offenders = HEADLESS.filter((f) => /Math\.random\s*\(/.test(stripComments(read(f))));
    expect(offenders).toEqual([]);
  });

  it('no DOM globals in packages (they run in workers and Node)', () => {
    const offenders = HEADLESS.filter((f) =>
      /\b(window|document|localStorage|navigator)\s*\./.test(stripComments(read(f))),
    );
    expect(offenders).toEqual([]);
  });

  it('lists every file over 800 lines', () => {
    const all = [...walk('packages', code), ...walk('apps', code), ...walk('tools', code)];
    const long = all.filter((f) => read(f).split('\n').length > 800 && !(f in LONG_FILES));
    expect(long).toEqual([]);
  });

  it('no player-visible text literals in client UI (use t(key); docs/systems/i18n.md)', () => {
    const ui = walk('apps/client/src', (n) => n.endsWith('.tsx'));
    const offenders: string[] = [];
    for (const f of ui) {
      const src = stripComments(read(f));
      // JSX text: a run of 2+ letters between a tag close and the next tag/brace.
      for (const m of src.matchAll(/>\s*([A-Za-z][A-Za-z ,.'!?-]{1,})\s*</g)) {
        offenders.push(`${f}: "${(m[1] as string).trim()}"`);
      }
      for (const m of src.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"{]*[A-Za-z]{2}[^"]*)"/g)) {
        offenders.push(`${f}: attribute "${m[1]}"`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('no colour literal in the client outside tokens.css (golden rule: colours only from ui/kit/tokens.css)', () => {
    const css = walk('apps/client/src', (n) => n.endsWith('.css')).filter(
      (f) => !f.endsWith('ui/kit/tokens.css'),
    );
    const ui = walk('apps/client/src', (n) => /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n));
    const offenders = [
      ...css.filter((f) =>
        /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|oklch|oklab)\(/i.test(stripComments(read(f))),
      ),
      ...ui.filter((f) => /['"`](#[0-9a-f]{3,8}|(rgba?|hsla?)\()/i.test(stripComments(read(f)))),
    ];
    expect(offenders).toEqual([]);
  });

  it('no code in the simulation or the generator names a content id (ADR 0013: rules match kinds and tags)', () => {
    const ids = ['enemies', 'boons', 'resources', 'discoveries', 'upgrades', 'supports', 'structures']
      .flatMap((kind) => walk(`packages/game-data/data/${kind}`, (n) => n.endsWith('.json')))
      .map((f) => basename(f, '.json'));
    expect(ids.length).toBeGreaterThan(15);
    const rules = ['packages/game-core/src', 'packages/worldgen/src'].flatMap((dir) =>
      walk(dir, (n) => n.endsWith('.ts') && !n.endsWith('.test.ts')),
    );
    const offenders = rules.flatMap((f) => {
      const src = stripComments(read(f));
      return ids.filter((id) => new RegExp(`['"\`]${id}['"\`]`).test(src)).map((id) => `${f}: ${id}`);
    });
    expect(offenders).toEqual([]);
  });
});
