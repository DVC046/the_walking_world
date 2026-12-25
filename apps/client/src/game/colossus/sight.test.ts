import { NEUTRAL_FRAME, SIEGE_AHEAD, SIEGE_WORKING, sendGroup, stream } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { shownBoss } from '../boss/look';
import { playSample } from '../sample';
import { Session } from '../session';
import { BOSS_SIGHT, makeSights, ROCKS_SIGHT, SIEGE_REACH, siegeFocus, sightsBeyond } from './sight';

function session(play: string): Session {
  const s = playSample(`?play=${play}`);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return new Session(s.options, () => NEUTRAL_FRAME);
}

describe('what the colossus must not hide', () => {
  it('fades before a boss on the field, by its rank', () => {
    const live = session('the_black_gate');
    const world = live.world;
    const pool = makeSights();
    expect(sightsBeyond(world, pool)).toBe(0);
    const kind = world.hollow.table.defs.findIndex((d) => d.rank === 'boss');
    let sent = 0;
    for (let k = 0; k < 40 && sent === 0; k++) {
      sent = sendGroup(world, kind, 1, 'any', stream(world, `test:sight:${k}`));
      for (let j = 0; j < 15; j++) live.tick();
    }
    expect(sent).toBe(1);
    const slot = shownBoss(world);
    expect(sightsBeyond(world, pool)).toBe(1);
    expect(pool[0]).toEqual({ x: world.hollow.table.x[slot], y: BOSS_SIGHT, z: world.hollow.table.z[slot] });
  });

  it('fades before the rocks and holds them beside the Wayfarer while the siege works, within reach', () => {
    const live = session('hollow_ravine');
    const world = live.world;
    const siege = world.siege;
    expect(siege.stopAt).toBeGreaterThan(0);
    const pool = makeSights();
    const out: { x: number; z: number }[] = [];
    const near = { x: siege.x, z: siege.z - 8 };
    expect(siege.stage).toBe(SIEGE_AHEAD);
    expect(sightsBeyond(world, pool)).toBe(0);
    expect(siegeFocus(world, near, out)).toBe(false);
    siege.stage = SIEGE_WORKING;
    expect(sightsBeyond(world, pool)).toBe(1);
    expect(pool[0]).toEqual({ x: siege.x, y: ROCKS_SIGHT, z: siege.z });
    expect(siegeFocus(world, near, out)).toBe(true);
    expect(out).toEqual([{ x: siege.x, z: siege.z }]);
    expect(siegeFocus(world, { x: siege.x, z: siege.z - SIEGE_REACH - 1 }, out)).toBe(false);
    expect(out).toHaveLength(0);
  });
});
