import { chargeRunSteps, LEAP_STEPS, line } from '@ww/game-core';
import { ENEMIES_BY_ID } from '@ww/game-data';
import { describe, expect, it } from 'vitest';
import { warningFill } from '../../rendering/effects/telegraph';
import {
  createPose,
  DIE_STEPS,
  fallenPose,
  frameAt,
  HURT_STEPS,
  hollowPose,
  kindClips,
  LAND_AT,
  LAND_STEPS,
  ROUSE_GLOW_STEPS,
  rousedGlow,
  SINK_STEPS,
  STRIKE_STEPS,
} from './pose';

// The clips of the game's Hollowling, as its model names them (docs/game/compendium/hollow.md).
const NAMES = ['crawl', 'bite_wind', 'bite', 'hurt', 'die'];
const hollowling = ENEMIES_BY_ID.hollowling;

describe('the clip a Hollow plays', () => {
  it('finds the move, hurt and die clips and its attacks by their kind', () => {
    if (!hollowling) throw new Error('no hollowling in the content');
    const clips = kindClips(hollowling, NAMES);
    expect(clips.move).toBe(0);
    expect(clips.hurt).toBe(3);
    expect(clips.die).toBe(4);
    expect(clips.attacks.bite).toEqual({ wind: 1, strike: 2 });
    // A model without a clip for an attack shows its move clip through it.
    expect(kindClips(hollowling, ['crawl']).attacks).toEqual({});
  });

  it("winds a Ravager's charge with its own clips, and its bite like the charge (the same line) with its own strike", () => {
    const ravager = ENEMIES_BY_ID.ravager;
    if (!ravager) throw new Error('no ravager in the content');
    // The model's clips (docs/game/compendium/hollow.md#ravager).
    const clips = kindClips(ravager, ['run', 'charge_wind', 'charge', 'bite', 'climb', 'hurt', 'die']);
    expect(clips.move).toBe(0);
    expect(clips.attacks.charge).toEqual({ wind: 1, strike: 2 });
    expect(clips.attacks.bite).toEqual({ wind: 1, strike: 3 });
  });

  it("plays a Ravager's charge over the simulation's run, ending on the strike, not after it", () => {
    const ravager = ENEMIES_BY_ID.ravager;
    const charge = ravager?.attacks.find((a) => a.kind === 'charge');
    if (!ravager || charge?.kind !== 'charge') throw new Error('no ravager charge in the content');
    const clips = kindClips(ravager, ['run', 'charge_wind', 'charge', 'bite', 'climb', 'hurt', 'die']);
    const attack = { kind: 'charge', warned: 100, strikeAt: 100 + charge.warn } as const;
    const run = chargeRunSteps(charge, charge.warn);
    expect(run).toBeGreaterThan(0);
    expect(run).toBeLessThan(charge.warn);
    const start = attack.strikeAt - run;
    const pose = createPose();
    // The crouch over the warning until the run.
    hollowPose(clips, attack, (100 + start) / 2, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.clip).toBe(1);
    expect(pose.phase).toBeCloseTo(0.5, 9);
    // The run: the charge clip from its start to the strike.
    hollowPose(clips, attack, start, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose).toMatchObject({ clip: 2, phase: 0, tell: 1 });
    hollowPose(clips, attack, start + run / 2, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.phase).toBeCloseTo(0.5, 9);
    // After the strike: moving again, the charge not played a second time.
    hollowPose(clips, attack, attack.strikeAt + 1, Number.NEGATIVE_INFINITY, 0.5, pose);
    expect(pose.clip).toBe(0);
  });

  it('winds up over exactly the warning, as the ground marking fills, then strikes and moves again', () => {
    if (!hollowling) throw new Error('no hollowling in the content');
    const clips = kindClips(hollowling, NAMES);
    const attack = {
      kind: 'bite',
      shape: line(0, 0, 0, 1, 1.4, 0.6),
      warned: 100,
      strikeAt: 130,
      struck: false,
    } as const;
    const pose = createPose();
    for (const now of [100, 110, 120, 129.5]) {
      hollowPose(clips, attack, now, Number.NEGATIVE_INFINITY, 0, pose);
      expect(pose.clip).toBe(1);
      expect(pose.phase).toBeCloseTo(warningFill(attack, now), 9);
      expect(pose.tell).toBe(pose.phase);
    }
    hollowPose(clips, attack, 130 + STRIKE_STEPS / 2, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.clip).toBe(2);
    expect(pose.phase).toBeCloseTo(0.5, 9);
    hollowPose(clips, attack, 130 + STRIKE_STEPS, Number.NEGATIVE_INFINITY, 2.25, pose);
    expect(pose.clip).toBe(0);
    expect(pose.phase).toBeCloseTo(0.25, 9);
  });

  it('flashes and plays hurt after a hit; an attack it has no clip for leaves it moving', () => {
    if (!hollowling) throw new Error('no hollowling in the content');
    const clips = kindClips(hollowling, NAMES);
    const pose = createPose();
    hollowPose(clips, undefined, 50, 50, 0, pose);
    expect(pose.flash).toBe(1);
    expect(pose.clip).toBe(3);
    hollowPose(clips, undefined, 50 + HURT_STEPS, 50, 0, pose);
    expect(pose.flash).toBe(0);
    expect(pose.clip).toBe(0);
    hollowPose(clips, { kind: 'spit', warned: 0, strikeAt: 40 }, 10, -100, 0, pose);
    expect(pose.clip).toBe(0);
    expect(pose.tell).toBe(0);
    // A support's attack (no kind) leaves it moving too.
    hollowPose(clips, { kind: undefined, warned: 0, strikeAt: 40 }, 10, -100, 0, pose);
    expect(pose.clip).toBe(0);
    expect(pose.tell).toBe(0);
  });

  it("crouches a Stalker's leap over its warning, flies over the simulation's last steps and lands on the strike", () => {
    const stalker = ENEMIES_BY_ID.hollow_stalker;
    if (!stalker) throw new Error('no hollow_stalker in the content');
    // The model's clips (docs/game/compendium/hollow.md#hollow-stalker).
    const clips = kindClips(stalker, ['stalk', 'leap_wind', 'leap', 'bite', 'hurt', 'die']);
    expect(clips.attacks.leap).toEqual({ wind: 1, strike: 2 });
    const attack = { kind: 'leap', warned: 100, strikeAt: 160 } as const;
    const lift = 160 - LEAP_STEPS;
    const pose = createPose();
    // The crouch: the wind clip over the warning until the flight, the tell rising with the warning.
    hollowPose(clips, attack, 100, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose).toMatchObject({ clip: 1, phase: 0, tell: 0 });
    hollowPose(clips, attack, (100 + lift) / 2, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.clip).toBe(1);
    expect(pose.phase).toBeCloseTo(0.5, 9);
    expect(pose.tell).toBeCloseTo(((100 + lift) / 2 - 100) / 60, 9);
    // The flight: the leap clip from the lift to its landing on the strike's step.
    hollowPose(clips, attack, lift, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose).toMatchObject({ clip: 2, phase: 0, tell: 1 });
    hollowPose(clips, attack, 160 - 0.001, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.phase).toBeCloseTo(LAND_AT, 3);
    // The landing, then moving again.
    hollowPose(clips, attack, 160 + LAND_STEPS / 2, Number.NEGATIVE_INFINITY, 0, pose);
    expect(pose.clip).toBe(2);
    expect(pose.phase).toBeCloseTo((1 + LAND_AT) / 2, 9);
    expect(pose.tell).toBe(0);
    hollowPose(clips, attack, 160 + LAND_STEPS, Number.NEGATIVE_INFINITY, 0.5, pose);
    expect(pose.clip).toBe(0);
  });

  it("lights a guard's eyes from the growl while it hunts, dark at its post", () => {
    expect(rousedGlow(500, -1)).toBe(0);
    expect(rousedGlow(100, 100)).toBe(0);
    expect(rousedGlow(100 + ROUSE_GLOW_STEPS / 2, 100)).toBeCloseTo(0.5);
    expect(rousedGlow(100 + ROUSE_GLOW_STEPS * 10, 100)).toBe(1);
  });

  it('shows a fallen body crumbling, then sinking, then gone', () => {
    const out = { phase: 0, sunk: 0 };
    expect(fallenPose(DIE_STEPS / 2, out)).toBe(true);
    expect(out).toEqual({ phase: 0.5, sunk: 0 });
    expect(fallenPose(DIE_STEPS + SINK_STEPS / 2, out)).toBe(true);
    expect(out).toEqual({ phase: 1, sunk: 0.5 });
    expect(fallenPose(DIE_STEPS + SINK_STEPS, out)).toBe(false);
    expect(fallenPose(-1, out)).toBe(false);
  });

  it('picks a key: looping clips wrap, the rest hold their end', () => {
    expect(frameAt(0.5, 24, true)).toBe(12);
    expect(frameAt(1.25, 24, true)).toBe(6);
    expect(frameAt(1.25, 24, false)).toBe(24);
    expect(frameAt(-0.5, 24, false)).toBe(0);
  });
});
