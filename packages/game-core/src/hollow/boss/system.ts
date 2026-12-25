// The bosses' part of the Hollow's step (docs/systems/boss.md), before any body steers: each boss's row is
// made for it, what it lost wears its open weak points (`weak.ts`), and it moves into its next phase when its health
// has fallen below it, roaring and calling its adds (`phases.ts`).
import type { World } from '../../world';
import { defOf } from '../table';
import { enterPhase } from './phases';
import { bossRow, isBoss } from './state';
import { wearWeakPoints } from './weak';

export function runBosses(world: World): void {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  for (let i = 0; i < t.count; i++) {
    if (!isBoss(t, i)) continue;
    const def = defOf(t, i);
    bossRow(b, t, i);
    wearWeakPoints(world, i, def);
    b.seen[i] = t.health[i] ?? 0;
    enterPhase(world, i, def);
  }
}
