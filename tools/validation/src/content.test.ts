import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attachmentProblems, showsProblems } from './attachments.ts';
import { validateContent } from './content.ts';
import { generate } from './generate.ts';
import { ROOT } from './paths.ts';

describe('content', () => {
  it('validates: schemas, ids, text keys and locales', () => {
    expect(validateContent()).toEqual([]);
  });

  it("shows an upgrade's attachment only on the sockets its asset goes on", async () => {
    expect(await attachmentProblems()).toEqual([]);
    const specs = [
      { id: 'knuckles', category: 'attachment', on: ['arm_l', 'arm_r'] },
      { id: 'blade', category: 'weapon', on: ['hand_r'] },
    ];
    const shows = (asset: string, sockets: string[]) => ({
      file: asset,
      entry: { shows: { asset, sockets } },
    });
    const found = showsProblems(
      [
        shows('knuckles', ['arm_l']),
        shows('knuckles', ['back_1']),
        shows('blade', ['hand_r']),
        shows('gone', ['arm_l']),
      ],
      specs,
    ).map((p) => p.problem);
    expect(found).toEqual([
      'shows "knuckles" on the socket "back_1", which it does not go on (it goes on arm_l, arm_r)',
      'shows "blade", a weapon, not an attachment',
      'shows the asset "gone", which has no spec in assets/',
    ]);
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
