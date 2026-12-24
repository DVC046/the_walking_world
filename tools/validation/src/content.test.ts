import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateContent } from './content.ts';
import { generate } from './generate.ts';
import { ROOT } from './paths.ts';

describe('content', () => {
  it('validates: schemas, ids, text keys and locales', () => {
    expect(validateContent()).toEqual([]);
  });
});

describe('generated files', () => {
  it('are current (run `pnpm gen` and commit the committed ones)', async () => {
    const stale = (await generate())
      .filter(
        (o) => !existsSync(join(ROOT, o.path)) || readFileSync(join(ROOT, o.path), 'utf8') !== o.content,
      )
      .map((o) => o.path);
    expect(stale).toEqual([]);
  });
});
