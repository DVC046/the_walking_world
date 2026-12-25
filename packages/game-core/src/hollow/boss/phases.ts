// A boss's phases (docs/systems/boss.md#phases, docs/game/08-enemies.md#the-ashen-maw): as its health falls below a
// phase's `below` it moves into that phase, one at a time and in order (never back), and only between its attacks:
// never while one of its own runs (a maul's rear with its weak points included) nor while it stands stunned or roaring.
// Entering a phase it roars: it stands and starts nothing for the phase's `roar` steps (`boss_roared` at it, `subject`
// its slot, `amount` the phase's index) and calls the phase's adds, each group round a spot on its edge of the
// colossus's way as the encounter's groups enter (`sendGroup`, the cap holding), from the stream
// `adds:<slot>:<phase>:<group>`.
import type { Enemy } from '@ww/shared/schemas';
import { sendGroup } from '../../encounter/director';
import { emit, stream, type World } from '../../world';

/** Moves the boss in slot `i` into its next phase when its health has fallen below it and it is free to: see above. */
export function enterPhase(world: World, i: number, def: Enemy): void {
  const phases = def.phases;
  if (!phases) return;
  const t = world.hollow.table;
  const b = world.hollow.boss;
  if ((t.attack[i] ?? -1) >= 0 || world.step <= (t.stunUntil[i] ?? -1)) return;
  const p = (b.phase[i] ?? -1) + 1;
  const next = phases[p];
  if (!next || (t.health[i] ?? 0) / def.health >= next.below) return;
  b.phase[i] = p;
  t.stunUntil[i] = world.step + next.roar - 1;
  emit(world, 'boss_roared', t.x[i] ?? 0, t.z[i] ?? 0, { subject: i, amount: p });
  for (let k = 0; k < next.adds.length; k++) {
    const add = next.adds[k];
    if (!add) continue;
    const kind = t.defs.findIndex((d) => d.id === add.enemy);
    sendGroup(world, kind, add.count, add.edge, stream(world, `adds:${i}:${p}:${k}`));
  }
}
