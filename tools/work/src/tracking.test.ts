import { describe, expect, it } from 'vitest';
import { appendLine, changelogLine, staleMarks } from './tracking.ts';

describe('changelogLine', () => {
  it('writes the summary on one line after the date, the card and its holder', () => {
    expect(changelogLine('2026-11-18', 'M9.A1', 'ana', ' the thing,\n  and its test. ')).toBe(
      '- 2026-11-18 M9.A1 (ana): the thing, and its test.',
    );
  });
});

describe('appendLine', () => {
  it('appends after the last line, whatever ends the file', () => {
    expect(appendLine('# Changelog\n\n- a\n\n', '- b')).toBe('# Changelog\n\n- a\n- b\n');
    expect(appendLine('- a', '- b')).toBe('- a\n- b\n');
  });
});

describe('staleMarks', () => {
  it('lists the marks without their quote', () => {
    expect(staleMarks('# Debt\n> ⚠ Stale since 2026-11-18: the runs. Lane C.\n- a line')).toEqual([
      '⚠ Stale since 2026-11-18: the runs. Lane C.',
    ]);
  });
});
