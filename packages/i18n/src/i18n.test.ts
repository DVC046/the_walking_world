import { describe, expect, it } from 'vitest';
import { formatMessage, messageArguments } from './format';
import { createTranslator, pseudoLocalize } from './translator';

describe('formatMessage', () => {
  it('fills arguments', () => {
    expect(formatMessage('Welcome back, {name}.', { name: 'Aldren' })).toBe('Welcome back, Aldren.');
  });

  it('chooses plural forms by the locale', () => {
    const msg = '{count, plural, =0 {No shards} one {# shard} other {# shards}}';
    expect(formatMessage(msg, { count: 0 })).toBe('No shards');
    expect(formatMessage(msg, { count: 1 })).toBe('1 shard');
    expect(formatMessage(msg, { count: 1200 })).toBe('1,200 shards');
    // Hungarian keeps a counted noun singular, so both forms read the same; the rules still apply.
    expect(formatMessage('{n, plural, one {# szilánk} other {# szilánk}}', { n: 3 }, 'hu')).toBe('3 szilánk');
  });

  it('keeps nested arguments inside plural cases', () => {
    expect(
      formatMessage('{n, plural, one {{who} found # relic} other {{who} found # relics}}', {
        n: 2,
        who: 'Maelis',
      }),
    ).toBe('Maelis found 2 relics');
  });

  it('lists the arguments a message needs', () => {
    expect(messageArguments('{who} found {n, plural, one {# {thing}} other {#}}')).toEqual([
      'n',
      'thing',
      'who',
    ]);
  });

  it('rejects unbalanced messages', () => {
    expect(() => formatMessage('{oops')).toThrow(SyntaxError);
  });
});

describe('createTranslator', () => {
  const fallback = { 'ui.menu.play': 'Play', 'ui.menu.quit': 'Quit' };

  it('falls back to the source language key by key, then to the key', () => {
    const missing: string[] = [];
    const t = createTranslator({
      locale: 'hu',
      catalog: { 'ui.menu.play': 'Játék' },
      fallback,
      onMissing: (k) => missing.push(k),
    });
    expect(t.t('ui.menu.play')).toBe('Játék');
    expect(t.t('ui.menu.quit')).toBe('Quit');
    expect(t.t('ui.menu.nope')).toBe('ui.menu.nope');
    expect(missing).toEqual(['ui.menu.nope']);
  });

  it('pseudo-localizes text but not arguments', () => {
    const out = pseudoLocalize('Hello {name}');
    expect(out.startsWith('⟦Hëllő {name}')).toBe(true);
    expect(out.endsWith('⟧')).toBe(true);
  });
});

describe('the translator reports the keys it translates', () => {
  it('calls onUse for every key asked, found or not', () => {
    const used: string[] = [];
    const tr = createTranslator({
      locale: 'en',
      catalog: {},
      fallback: { 'ui.a': 'A', 'ui.b': 'B {n}' },
      onUse: (key) => used.push(key),
    });
    tr.t('ui.a');
    tr.t('ui.b', { n: 2 });
    tr.t('ui.missing');
    expect(used).toEqual(['ui.a', 'ui.b', 'ui.missing']);
  });
});
