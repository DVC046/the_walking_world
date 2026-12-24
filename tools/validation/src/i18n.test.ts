import { fontFamily, isFontStack } from '@ww/i18n';
import { describe, expect, it } from 'vitest';
import {
  collectUsage,
  freezeDiff,
  isUsed,
  keysInSource,
  report,
  screensByKey,
  summary,
  toCsv,
  toXliff,
  usedIn,
} from './i18n.ts';

describe('i18n tooling', () => {
  it('finds keys in source: literals and template prefixes', () => {
    const found = keysInSource(
      "t('ui.menu.play'); t(`ui.sheet.$" + "{view}`); const n = 'not a key'; x.y.z;",
    );
    expect([...found.keys]).toEqual(['ui.menu.play']);
    expect([...found.prefixes]).toEqual(['ui.sheet.']);
  });

  it('reports unused keys, missing keys and long translations', () => {
    const usage = collectUsage([{ file: 'a.tsx', text: "t('ui.a.used'); t(`ui.b.$" + '{k}`)' }]);
    expect(isUsed('ui.b.anything', usage)).toBe(true);
    const r = report(
      { 'ui.a.used': 'Start the game', 'ui.b.one': 'One', 'ui.c.never': 'Never' },
      [{ code: 'de', catalog: { 'ui.a.used': 'Das Spiel jetzt wirklich starten' } }],
      usage,
    );
    expect(r.unused).toEqual(['ui.c.never']);
    expect(r.locales[0]?.missing).toEqual(['ui.b.one', 'ui.c.never']);
    expect(r.locales[0]?.long.map((l) => l.key)).toEqual(['ui.a.used']);
    expect(summary(r)).toEqual({ line: 'i18n: 3 keys · 1 unused · de: 2 missing, 1 long', findings: 4 });
    expect(summary(report({ 'ui.a.used': 'Start' }, [], usage))).toEqual({
      line: 'i18n: 1 keys · 0 unused · no translations yet',
      findings: 0,
    });
  });

  it('names where a key is used, through its template prefix when no file names it', () => {
    const usage = collectUsage([
      { file: 'a.tsx', text: "t('ui.a.used'); t(`ui.$" + '{k}`)' },
      { file: 'b.tsx', text: "t('ui.a.used'); t(`ui.b.$" + '{k}`)' },
    ]);
    expect(usedIn('ui.a.used', usage)).toBe('a.tsx');
    expect(usedIn('ui.b.one', usage)).toBe('b.tsx');
    expect(usedIn('ui.c.one', usage)).toBe('a.tsx');
    expect(usedIn('content.x.y', usage)).toBeUndefined();
  });

  it('exports escaped XLIFF and quoted CSV with context notes', () => {
    const units = [
      {
        key: 'ui.x.count',
        file: 'ui.json',
        source: 'Tiles & {count} <left>',
        target: undefined,
        where: 'a.tsx',
      },
      { key: 'ui.x.done', file: 'ui.json', source: 'Done, "really"', target: 'Fertig', where: undefined },
    ];
    const x = toXliff('de', units);
    expect(x).toContain('<source>Tiles &amp; {count} &lt;left&gt;</source>');
    expect(x).toContain('<target state="needs-translation"></target>');
    expect(x).toContain('<target state="translated">Fertig</target>');
    expect(x).toContain('Keep the arguments {count} as they are.');
    const csv = toCsv(units).split('\n');
    expect(csv[0]).toBe('key,file,source,target,notes');
    expect(csv[2]).toContain('"Done, ""really"""');
  });

  it('has a font plan: script families first, Latin after, generic last', () => {
    expect(isFontStack('cjk_ja')).toBe(true);
    expect(isFontStack('klingon')).toBe(false);
    expect(fontFamily(['cjk_ja'], 'body')).toBe('"Noto Sans JP", "Nunito Sans", sans-serif');
    expect(fontFamily([], 'display')).toBe('Cinzel, serif');
  });
});

describe('the translator kit’s context and the string freeze', () => {
  it('gathers each key’s screens and names their screenshots in the note', () => {
    const screens = screensByKey([
      {
        screen: 'landing',
        screenshot: 'screenshots/e2e-qps-landing.png',
        keys: ['ui.menu.play', 'ui.tagline'],
      },
      { screen: 'about', screenshot: 'screenshots/e2e-qps-about.png', keys: ['ui.tagline'] },
    ]);
    expect(screens.get('ui.tagline')?.map((s) => s.screen)).toEqual(['landing', 'about']);
    const xlf = toXliff('de', [
      {
        key: 'ui.tagline',
        file: 'ui.json',
        source: 'One thumb.',
        target: undefined,
        where: undefined,
        screens: screens.get('ui.tagline') ?? [],
      },
    ]);
    expect(xlf).toContain(
      'Seen on landing (screens/e2e-qps-landing.png), about (screens/e2e-qps-about.png).',
    );
  });

  it('reports what changed in the source since the freeze', () => {
    const frozen = { 'ui.a': 'A', 'ui.b': 'B', 'ui.gone': 'Gone' };
    const now = { 'ui.a': 'A', 'ui.b': 'B, reworded', 'ui.new': 'New' };
    expect(freezeDiff(frozen, now)).toEqual({ added: ['ui.new'], changed: ['ui.b'], removed: ['ui.gone'] });
    expect(freezeDiff(now, now)).toEqual({ added: [], changed: [], removed: [] });
  });
});
