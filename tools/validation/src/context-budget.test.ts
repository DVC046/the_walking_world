import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALWAYS_LOADED, ALWAYS_LOADED_TOTAL, DOC_BUDGETS, DOC_EXEMPT } from './budgets.ts';
import { ROOT, walk } from './paths.ts';

const size = (rel: string) => statSync(join(ROOT, rel)).size;

describe('context budgets (docs/project/context-budgets.md)', () => {
  it('CLAUDE.md imports exactly the budgeted always-loaded docs', () => {
    const claude = readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8');
    const imports = [...claude.matchAll(/^@(\S+)$/gm)].map((m) => m[1]);
    expect(imports.sort()).toEqual(
      Object.keys(ALWAYS_LOADED)
        .filter((f) => f !== 'CLAUDE.md')
        .sort(),
    );
  });

  it('keeps every always-loaded doc and their total within budget', () => {
    const over = Object.entries(ALWAYS_LOADED)
      .map(([file, max]) => ({ file, bytes: size(file), max }))
      .filter((f) => f.bytes > f.max);
    expect(over).toEqual([]);
    const total = Object.keys(ALWAYS_LOADED).reduce((s, f) => s + size(f), 0);
    expect(total).toBeLessThanOrEqual(ALWAYS_LOADED_TOTAL);
  });

  it('keeps each on-demand doc within the budget of its kind', () => {
    const over: string[] = [];
    // The most specific budget wins (compendium before game).
    const budgets = [...DOC_BUDGETS].sort((a, b) => b.path.length - a.path.length);
    const files = walk('docs', (n) => n.endsWith('.md')).concat(
      walk('.claude/skills', (n) => n.endsWith('.md')),
    );
    for (const file of files) {
      if (file in DOC_EXEMPT || file in ALWAYS_LOADED) continue;
      const budget = budgets.find((b) => file === b.path || file.startsWith(`${b.path}/`));
      if (!budget) continue;
      const bytes = size(file);
      if (bytes > budget.max) over.push(`${file}: ${bytes} B > ${budget.max} B (${budget.why})`);
    }
    expect(over).toEqual([]);
  });

  it('lists only exempt files that exist', () => {
    expect(Object.keys(DOC_EXEMPT).filter((f) => !existsSync(join(ROOT, f)))).toEqual([]);
  });
});
