import { createWorld, decodeLog, hashWorld, NEUTRAL_FRAME, quantizeMove } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample } from '../game/sample';
import { Session } from '../game/session';
import { Cheats, decodeCheats, encodeCheats, playWithCheats } from './cheats';

function options() {
  const s = playSample('?play&seed=cheats');
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return s.options;
}

describe('the dev panel’s cheats', () => {
  it('reads back the script it writes, and refuses anything else', () => {
    const entries = [
      { step: 3, cheat: { kind: 'god', on: true } },
      { step: 10, cheat: { kind: 'spawn', enemy: 0, count: 6 } },
      { step: 10, cheat: { kind: 'phase', phase: 2 } },
      { step: 40, cheat: { kind: 'energy' } },
      { step: 41, cheat: { kind: 'drain' } },
      { step: 41, cheat: { kind: 'fall' } },
      { step: 42, cheat: { kind: 'low' } },
      { step: 50, cheat: { kind: 'away', metres: 75 } },
      { step: 60, cheat: { kind: 'arrive' } },
      { step: 61, cheat: { kind: 'resonate' } },
      { step: 62, cheat: { kind: 'slay' } },
      { step: 63, cheat: { kind: 'visit', site: 1 } },
    ] as const;
    const text = encodeCheats(entries);
    expect(text).toBe(
      'c1 3:god:1,10:spawn:0:6,10:phase:2,40:energy,41:drain,41:fall,42:low,50:away:75,60:arrive,61:resonate,62:slay,63:visit:1',
    );
    expect(decodeCheats(text)).toEqual(entries);
    expect(decodeCheats('c1')).toEqual([]);
    for (const bad of [
      'w1 3:god:1',
      'c1 3:fly',
      'c1 -1:energy',
      'c1 3:spawn:0',
      'c1 3:energy:1',
      'c1 3:away',
      'c1 3:visit',
    ])
      expect(() => decodeCheats(bad)).toThrow(RangeError);
  });

  it('records each cheat at the step it took effect: the run replays with its script to the same hash', () => {
    const cheats = new Cheats();
    const s = new Session(
      options(),
      cheats.wrap(() => ({ ...NEUTRAL_FRAME, ...quantizeMove(0.3, 1) })),
    );
    for (let i = 0; i < 20; i++) s.tick();
    const before = s.world.hollow.table.alive;
    cheats.ask({ kind: 'god', on: true });
    cheats.ask({ kind: 'spawn', enemy: 0, count: 6 });
    s.world.colossus.energy = 0;
    s.tick();
    expect(s.world.hollow.table.alive).toBeGreaterThan(before);
    cheats.ask({ kind: 'energy' });
    cheats.ask({ kind: 'phase', phase: 1 });
    for (let i = 0; i < 300; i++) s.tick();
    expect(s.world.wayfarer.health).toBe(s.world.wayfarer.maxHealth);
    expect(s.world.encounter.phase).toBeGreaterThanOrEqual(1);
    expect(cheats.text()).toBe('c1 20:god:1,20:spawn:0:6,21:energy,21:phase:1');
    expect(cheats.seen.hit).toBeGreaterThan(0);

    // The energy set to 0 by hand above is not recorded, so replay what the panel can do: a fresh run.
    const again = new Cheats();
    const live = new Session(
      options(),
      again.wrap(() => NEUTRAL_FRAME),
    );
    for (let i = 0; i < 30; i++) live.tick();
    again.ask({ kind: 'spawn', enemy: 0, count: 6 });
    again.ask({ kind: 'god', on: true });
    for (let i = 0; i < 200; i++) live.tick();
    const world = createWorld(options());
    playWithCheats(world, decodeLog(live.logText()), decodeCheats(again.text()));
    expect(hashWorld(world)).toBe(live.hash());
  });

  it('fills the Resonator: an offer opens, the player’s choice is logged, and the run replays', () => {
    const cheats = new Cheats();
    const s = new Session(
      options(),
      cheats.wrap(() => NEUTRAL_FRAME),
      { choice: 'wait' },
    );
    for (let i = 0; i < 10; i++) s.tick();
    cheats.ask({ kind: 'resonate' });
    s.tick();
    expect(s.choosing).toBe(true);
    const card = s.world.resonator.offer?.[1]?.boon;
    s.choose(1);
    expect(s.world.boons).toEqual([card]);
    for (let i = 0; i < 20; i++) s.tick();
    const world = createWorld(options());
    playWithCheats(world, decodeLog(s.logText()), decodeCheats(cheats.text()));
    expect(hashWorld(world)).toBe(s.hash());
  });

  it('sets the Wayfarer down far from the colossus, on open ground, and replays', () => {
    const cheats = new Cheats();
    const s = new Session(
      options(),
      cheats.wrap(() => NEUTRAL_FRAME),
    );
    s.tick();
    cheats.ask({ kind: 'away', metres: 75 });
    s.tick();
    s.tick();
    const { wayfarer: w, colossus: c } = s.world;
    expect(Math.hypot(w.x - c.x, w.z - c.z)).toBeGreaterThan(70);
    expect(s.world.wake.band).toBe('lost');
    const world = createWorld(options());
    playWithCheats(world, decodeLog(s.logText()), decodeCheats(cheats.text()));
    expect(hashWorld(world)).toBe(s.hash());
  });

  it('fells every Hollow on the field, as if struck down, and replays', () => {
    const cheats = new Cheats();
    const s = new Session(
      options(),
      cheats.wrap(() => NEUTRAL_FRAME),
    );
    s.tick();
    cheats.ask({ kind: 'spawn', enemy: 0, count: 6 });
    s.tick();
    const alive = () => Array.from(s.world.hollow.table.used).filter((u) => u === 1).length;
    expect(alive()).toBeGreaterThan(0);
    cheats.ask({ kind: 'slay' });
    s.tick();
    s.tick();
    expect(alive()).toBe(0);
    const world = createWorld(options());
    playWithCheats(world, decodeLog(s.logText()), decodeCheats(cheats.text()));
    expect(hashWorld(world)).toBe(s.hash());
  });

  it('a fall is lifted while the core can pay for it; emptied, the next fall loses the map', () => {
    const cheats = new Cheats();
    const s = new Session(
      options(),
      cheats.wrap(() => NEUTRAL_FRAME),
    );
    s.tick();
    cheats.ask({ kind: 'energy' });
    cheats.ask({ kind: 'fall' });
    s.tick();
    expect(s.world.objective.liftAt).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) s.tick();
    expect(s.world.objective.lifted).toBe(1);
    expect(s.world.wayfarer.health).toBeGreaterThan(0);
    cheats.ask({ kind: 'drain' });
    cheats.ask({ kind: 'fall' });
    s.tick();
    expect(s.world.ended).toBe(true);
    expect(s.world.objective.summary).toMatchObject({ outcome: 'fallen', fell: 'wayfarer', lifted: 1 });
    expect(decodeCheats(cheats.text()).map((e) => e.cheat.kind)).toEqual(['energy', 'fall', 'drain', 'fall']);
  });
  it('sets the Wayfarer down within reach of the site asked for, and replays', () => {
    const built = playSample('?play=broken_causeway&seed=cheats');
    if ('problems' in built) throw new Error(built.problems.join('; '));
    const cheats = new Cheats();
    const s = new Session(
      built.options,
      cheats.wrap(() => NEUTRAL_FRAME),
    );
    s.tick();
    const last = s.world.sites.list.length - 1;
    expect(last).toBeGreaterThanOrEqual(0);
    cheats.ask({ kind: 'visit', site: last });
    s.tick();
    s.tick();
    const at = s.world.sites.list[last]?.site.at ?? { x: 0, z: 0 };
    const w = s.world.wayfarer;
    expect(Math.hypot(w.x - at.x, w.z - at.z)).toBeLessThan(2.5);
    const world = createWorld(built.options);
    playWithCheats(world, decodeLog(s.logText()), decodeCheats(cheats.text()));
    expect(hashWorld(world)).toBe(s.hash());
  });
});
