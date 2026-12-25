import { NEUTRAL_FRAME, sendGroup, stream } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample } from '../sample';
import { Session } from '../session';
import {
  type BossMoment,
  bossClips,
  bossFocus,
  bossLook,
  bossPose,
  createBossPose,
  FALL_STEPS,
  fallenBoss,
  gatePlace,
  RISE_STEPS,
  roarEnd,
  SHOW_REACH,
  SLAB_NEAR,
  shownBoss,
  slabOpacity,
  WEAK_FLASH,
  WEAK_SHUT,
  weakGlow,
} from './look';

/** The Ashen Maw's clips, in its model's order (assets/boss/ashen_maw). */
const MAW_CLIPS = ['walk', 'maul_wind', 'maul', 'ring_wind', 'ring', 'roar', 'stagger', 'hurt', 'die'];

/** The Black Gate's map with the Maw sent in at once (the dev panel's way), and its slot. */
function withMaw(): { session: Session; slot: number } {
  const s = playSample('?play=the_black_gate');
  if ('problems' in s) throw new Error(s.problems.join('; '));
  const session = new Session(s.options, () => NEUTRAL_FRAME);
  const world = session.world;
  const kind = world.hollow.table.defs.findIndex((d) => d.rank === 'boss');
  expect(kind).toBeGreaterThanOrEqual(0);
  // A place on an edge it fits: tried again a little later where none is found.
  let sent = 0;
  for (let k = 0; k < 40 && sent === 0; k++) {
    sent = sendGroup(world, kind, 1, 'any', stream(world, `test:maw:${k}`));
    for (let j = 0; j < 15; j++) session.tick();
  }
  expect(sent).toBe(1);
  const slot = shownBoss(world);
  expect(slot).toBeGreaterThanOrEqual(0);
  return { session, slot };
}

const moment = (over: Partial<BossMoment> = {}): BossMoment => ({
  attack: undefined,
  now: 100,
  hurtAt: Number.NEGATIVE_INFINITY,
  cycle: 0.25,
  roarAt: -1,
  roarUntil: -1,
  stunAt: -1,
  stunUntil: -1,
  ...over,
});

describe("the boss's bar", () => {
  it('follows the boss on the field: its health, its phases marked, no weak points while shut', () => {
    const { session, slot } = withMaw();
    const look = bossLook(session.world, slot, -1);
    expect(look?.rank).toBe('boss');
    expect(look?.health).toBe(look?.maxHealth);
    expect(look?.marks).toEqual([0.6, 0.3]);
    expect(look?.phase).toBe(-1);
    expect(look?.roaring).toBe(false);
    expect(look?.weak).toEqual([]);
    expect(session.projection().boss?.enemy).toBe(look?.enemy);
    expect(bossLook(session.world, -1, -1)).toBeNull();
  });

  it('roars into its next phase below its threshold, for the phase’s roar, and the projection says so', () => {
    const { session, slot } = withMaw();
    const world = session.world;
    const t = world.hollow.table;
    t.health[slot] = 0.55 * (session.projection().boss?.maxHealth ?? 0);
    let roared = -1;
    for (let k = 0; k < 900 && roared < 0; k++) {
      session.tick();
      for (const e of world.events) if (e.type === 'boss_roared') roared = roarEnd(world, e);
    }
    expect(roared).toBeGreaterThan(world.step);
    const p = session.projection().boss;
    expect(p?.phase).toBe(0);
    expect(p?.roaring).toBe(true);
    // The roar holds it on the stun clock, which ends a step before the roar does: the client tells them apart so.
    expect(t.stunUntil[slot]).toBe(roared - 1);
  });
});

describe('its clips and its pose', () => {
  const def = (() => {
    const { session, slot } = withMaw();
    const t = session.world.hollow.table;
    return t.defs[t.kind[slot] ?? 0];
  })();
  if (!def) throw new Error('no Maw');
  const clips = bossClips(def, MAW_CLIPS);
  const out = createBossPose();

  it('finds its roar and stagger, and burrows by the kinds it has no wind for (the leap)', () => {
    expect(clips.roar).toBe(5);
    expect(clips.stagger).toBe(6);
    expect(clips.attacks.maul?.wind).toBe(1);
    expect(clips.burrows.has('leap')).toBe(true);
    expect(clips.burrows.has('maul')).toBe(false);
  });

  it('sinks over a burrow’s warning, is under before it strikes, and erupts with the roar’s start', () => {
    const attack = { kind: 'leap' as const, warned: 0, strikeAt: 90 };
    expect(bossPose(clips, moment({ attack, now: 0 }), out).sink).toBe(0);
    expect(bossPose(clips, moment({ attack, now: 20 }), out).sink).toBeGreaterThan(0);
    expect(bossPose(clips, moment({ attack, now: 70 }), out).sink).toBe(1);
    const rising = bossPose(clips, moment({ attack, now: 90 + RISE_STEPS / 2 }), out);
    expect(rising.clip).toBe(clips.roar);
    expect(rising.sink).toBeGreaterThan(0);
    expect(rising.sink).toBeLessThan(1);
    expect(bossPose(clips, moment({ attack, now: 90 + RISE_STEPS }), out).sink).toBe(0);
  });

  it('roars between phases, staggers while stunned, else plays a Hollow’s clips', () => {
    const roar = bossPose(clips, moment({ now: 160, roarAt: 100, roarUntil: 220 }), out);
    expect(roar.clip).toBe(clips.roar);
    expect(roar.phase).toBeCloseTo(0.5);
    const stun = bossPose(clips, moment({ now: 130, stunAt: 100, stunUntil: 159 }), out);
    expect(stun.clip).toBe(clips.stagger);
    expect(stun.phase).toBeCloseTo(0.5);
    const maul = { kind: 'maul' as const, warned: 50, strikeAt: 125 };
    expect(bossPose(clips, moment({ attack: maul, now: 80 }), out).clip).toBe(clips.attacks.maul?.wind);
    expect(bossPose(clips, moment(), out).clip).toBe(clips.move);
  });

  it('crumbles where it fell, then sinks, then is gone', () => {
    const fall = { phase: 0, sunk: 0 };
    expect(fallenBoss(FALL_STEPS / 2, fall)).toBe(true);
    expect(fall.phase).toBeCloseTo(0.5);
    expect(fall.sunk).toBe(0);
    expect(fallenBoss(FALL_STEPS + 10, fall)).toBe(true);
    expect(fall.sunk).toBeGreaterThan(0);
    expect(fallenBoss(10_000, fall)).toBe(false);
    expect(fallenBoss(-1, fall)).toBe(false);
  });
});

describe('its weak points', () => {
  it('glow dull while shut, bright while open, flash then go dark once broken', () => {
    expect(weakGlow(10, undefined, -1)).toBe(WEAK_SHUT);
    expect(weakGlow(10, 0.6, -1)).toBeGreaterThan(1);
    expect(weakGlow(100, 0, 100)).toBe(WEAK_FLASH);
    expect(weakGlow(150, 0, 100)).toBe(0);
  });
});

describe('the camera and the gate', () => {
  it('holds the boss and the colossus beside the Wayfarer while a boss is on the field, those within reach', () => {
    const { session, slot } = withMaw();
    const world = session.world;
    const t = world.hollow.table;
    const out: { x: number; z: number }[] = [];
    const near = { x: (t.x[slot] ?? 0) + 3, z: t.z[slot] ?? 0 };
    const far = { x: near.x + SHOW_REACH * 3, z: near.z };
    expect(bossFocus(world, near, far, out)).toBe(true);
    expect(out).toEqual([{ x: t.x[slot], z: t.z[slot] }]);
    expect(bossFocus(world, near, near, out)).toBe(true);
    expect(out).toHaveLength(2);
    t.used[slot] = 0;
    expect(bossFocus(world, near, near, out)).toBe(false);
    expect(out).toHaveLength(0);
  });

  it('stands across the route at its row, facing the south; its slabs fade as the Wayfarer comes near', () => {
    const route = [
      { x: 10, z: 0 },
      { x: 20, z: 100 },
    ];
    const place = gatePlace({ x: 0, z: 50 }, route);
    expect(place).toEqual({ x: 15, z: 50, facing: Math.PI });
    expect(slabOpacity(100)).toBe(1);
    expect(slabOpacity(0)).toBe(SLAB_NEAR);
    expect(slabOpacity(7)).toBeGreaterThan(SLAB_NEAR);
    expect(slabOpacity(7)).toBeLessThan(1);
  });

  it("stands at the Black Gate map's gate", () => {
    const s = playSample('?play=the_black_gate');
    if ('problems' in s) throw new Error(s.problems.join('; '));
    expect(s.look?.gate).toBe('black_gate');
    expect(s.options.map.gate).not.toBeNull();
  });
});
