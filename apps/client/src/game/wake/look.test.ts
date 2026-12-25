import { Button, type InputFrame, NEUTRAL_FRAME, RECALL_HOLD, type SimEvent } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample } from '../sample';
import { Session } from '../session';
import {
  FLIGHT_ARC,
  flightHeight,
  flightShare,
  flightTime,
  makeCrossings,
  makeRecallPaint,
  musicThin,
  noteCrossings,
  quietPhase,
  RECALL_FLIGHT,
  RING_GLOW_STEPS,
  RING_REST,
  ROUTE_FADE,
  ROUTE_STEPS,
  recallPaint,
  ringGlow,
  routeShown,
} from './look';
import { BandWatch, lastMusicCue, listenMusic, type MusicCue, resetMusic } from './music';

/** The causeway with the input the test holds; the Wayfarer starts by the colossus. */
function causeway() {
  const s = playSample('?play');
  if ('problems' in s) throw new Error(s.problems.join('; '));
  const held: { frame: InputFrame } = { frame: NEUTRAL_FRAME };
  const session = new Session(s.options, () => held.frame);
  const seen: SimEvent[] = [];
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      session.tick();
      seen.push(...session.events);
      session.events.length = 0;
    }
  };
  return { session, held, seen, tick };
}

describe('the Wake on the ground', () => {
  it('rests faint and brightens at a crossing, fading back over its steps', () => {
    expect(ringGlow(100, -1)).toBe(RING_REST);
    expect(ringGlow(100, 100)).toBe(1);
    const half = ringGlow(100 + RING_GLOW_STEPS / 2, 100);
    expect(half).toBeGreaterThan(RING_REST);
    expect(half).toBeLessThan(1);
    expect(ringGlow(100 + RING_GLOW_STEPS, 100)).toBe(RING_REST);
  });

  it('shows the route for a few seconds after leaving, fading in and out; always outside in a quiet phase', () => {
    expect(routeShown(50, -1, false)).toBe(0);
    expect(routeShown(100, 100, false)).toBe(0);
    expect(routeShown(100 + ROUTE_FADE, 100, false)).toBe(1);
    expect(routeShown(100 + ROUTE_STEPS / 2, 100, false)).toBe(1);
    expect(routeShown(100 + ROUTE_STEPS - ROUTE_FADE / 2, 100, false)).toBeCloseTo(0.5);
    expect(routeShown(100 + ROUTE_STEPS, 100, false)).toBe(0);
    expect(routeShown(100 + ROUTE_STEPS * 3, 100, true)).toBe(1);
  });

  it('reads the quiet phase from the encounter, and the crossings from the events', () => {
    const { session, seen, tick } = causeway();
    tick(2);
    // The causeway opens on a quiet phase (encounters/causeway_crossing.json).
    expect(quietPhase(session.world)).toBe(true);
    const c = makeCrossings();
    noteCrossings(c, [
      { type: 'wake_left', step: 10, x: 1, z: 2 } as SimEvent,
      { type: 'wake_entered', step: 30, x: 1, z: 2 } as SimEvent,
      { type: 'recalled', step: 30, x: 5, z: 6 } as SimEvent,
    ]);
    expect(c).toMatchObject({ crossedAt: 30, leftAt: 10, pulledAt: 30, px: 5, pz: 6 });
    expect(seen.some((e) => e.type === 'wake_left')).toBe(false);
  });
});

describe('the recall button', () => {
  it('hides in the Wake, shows outside, fills while held and rests after the pull', () => {
    const { session, held, seen, tick } = causeway();
    const paint = makeRecallPaint();
    tick(1);
    expect(recallPaint(session.world, paint).offered).toBe(false);

    // Out of the Wake: 20 m east of the colossus.
    const w = session.world.wayfarer;
    w.x = session.world.colossus.x + 20;
    w.z = session.world.colossus.z + 10;
    tick(1);
    expect(session.world.wake.band).toBe('exploring');
    expect(seen.some((e) => e.type === 'wake_left')).toBe(true);
    expect(recallPaint(session.world, paint)).toMatchObject({
      offered: true,
      hold: 0,
      cooldown: 0,
      lost: false,
    });

    held.frame = { ...NEUTRAL_FRAME, buttons: Button.recall };
    tick(RECALL_HOLD / 2);
    expect(recallPaint(session.world, paint).hold).toBeCloseTo(0.5, 1);
    tick(RECALL_HOLD / 2 + 1);
    expect(seen.some((e) => e.type === 'recalled')).toBe(true);
    expect(session.world.wake.band).toBe('wake');
    expect(recallPaint(session.world, paint).offered).toBe(false);

    // Out again: the rest shows; beyond the lost band none.
    held.frame = NEUTRAL_FRAME;
    w.x = session.world.colossus.x + 20;
    w.z = session.world.colossus.z + 10;
    tick(1);
    const cooling = recallPaint(session.world, paint);
    expect(cooling.offered).toBe(true);
    expect(cooling.cooldown).toBeGreaterThan(0.9);
    w.z = session.world.colossus.z + 75;
    w.x = session.world.colossus.x;
    tick(1);
    expect(recallPaint(session.world, paint)).toMatchObject({ offered: true, cooldown: 0, lost: true });
  });
});

describe("the recall's flight", () => {
  it('leaves and lands softly over its steps, over an arc', () => {
    expect(flightTime(-1)).toBe(-1);
    expect(flightTime(0)).toBe(0);
    expect(flightTime(RECALL_FLIGHT / 2)).toBeCloseTo(0.5, 9);
    expect(flightTime(RECALL_FLIGHT)).toBe(-1);
    expect(flightShare(0)).toBe(0);
    expect(flightShare(0.5)).toBeCloseTo(0.5, 9);
    expect(flightShare(1)).toBe(1);
    expect(flightShare(0.1)).toBeLessThan(0.1);
    expect(flightHeight(0)).toBe(0);
    expect(flightHeight(0.5)).toBeCloseTo(FLIGHT_ARC, 9);
    expect(flightHeight(1)).toBe(0);
  });

  it('draws the Wayfarer along the way from where it stood, the simulation set down in one step', () => {
    const { session, held, seen, tick } = causeway();
    tick(1);
    const w = session.world.wayfarer;
    const from = { x: session.world.colossus.x + 20, z: session.world.colossus.z + 10 };
    w.x = from.x;
    w.z = from.z;
    tick(1);
    expect(session.flight).toBe(-1);
    held.frame = { ...NEUTRAL_FRAME, buttons: Button.recall };
    for (let i = 0; i < RECALL_HOLD * 2 && !seen.some((e) => e.type === 'recalled'); i++) tick(1);
    held.frame = NEUTRAL_FRAME;
    const to = { x: w.x, z: w.z };
    expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(10);
    // The pull's step drawn: where it stood.
    expect(session.flight).toBe(0);
    expect(session.view().wayfarer).toMatchObject({ x: from.x, z: from.z, speed: 0 });
    // Halfway through the flight: halfway along the way (it stands where it was set down).
    tick(RECALL_FLIGHT / 2);
    expect(session.flight).toBeCloseTo(0.5, 9);
    const mid = session.view().wayfarer;
    expect(mid.x).toBeCloseTo((from.x + to.x) / 2, 1);
    expect(mid.z).toBeCloseTo((from.z + to.z) / 2, 1);
    // Landed: drawn where the simulation has it.
    tick(RECALL_FLIGHT / 2);
    expect(session.flight).toBe(-1);
    expect(session.view().wayfarer.x).toBeCloseTo(w.x, 9);
  });
});

describe('the music thinning', () => {
  it('thins by the band and cues once per change', () => {
    expect(musicThin('wake')).toBe(0);
    expect(musicThin('exploring')).toBeLessThan(musicThin('far'));
    expect(musicThin('lost')).toBe(1);
    resetMusic();
    const heard: MusicCue[] = [];
    const stop = listenMusic((c) => heard.push(c));
    const watch = new BandWatch();
    expect(watch.update('wake', 1)).toBe(true);
    expect(watch.update('wake', 2)).toBe(false);
    expect(watch.update('far', 3)).toBe(true);
    stop();
    watch.update('lost', 4);
    expect(heard.map((c) => c.band)).toEqual(['wake', 'far']);
    expect(lastMusicCue()).toMatchObject({ band: 'lost', thin: 1, step: 4 });
  });
});
