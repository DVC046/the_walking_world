// The bosses' part of the Hollow's step (docs/systems/boss.md), before any body steers: each boss's row is
// made for it, what it lost wears its open weak points (`weak.ts`), and it moves into the deepest phase its health has
// fallen below, never back and never while an attack of its own runs. (The roar between phases and the adds: M3.A4b.)
import type { World } from '../../world';
import { defOf } from '../table';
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
    if ((t.attack[i] ?? -1) >= 0 || !def.phases) continue;
    const share = (t.health[i] ?? 0) / def.health;
    let phase = b.phase[i] ?? -1;
    for (let p = phase + 1; p < def.phases.length; p++) if (share < (def.phases[p]?.below ?? 0)) phase = p;
    b.phase[i] = phase;
  }
}
