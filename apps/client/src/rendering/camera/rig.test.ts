import { describe, expect, it } from 'vitest';
import { aimPoint, distanceFor, FOV, frameFor, LEAN_MAX, PITCH, VIEW_DIRECTION, YAW } from './framing';
import { CameraRig, type Focus, KEEP_LOW, keepInView, MOMENT_MAX, middleOf } from './rig';

const PHONE = 390 / 844;
const DESKTOP = 1440 / 900;

describe('the framing', () => {
  it('looks about 50° down from 225° round, the route (+Z) running up the screen', () => {
    expect((PITCH * 180) / Math.PI).toBeCloseTo(50);
    expect((YAW * 180) / Math.PI).toBeCloseTo(225);
    // The camera stands south of what it looks at: north lies away from it, up the screen.
    expect(VIEW_DIRECTION.z).toBeLessThan(0);
    expect(Math.hypot(VIEW_DIRECTION.x, VIEW_DIRECTION.y, VIEW_DIRECTION.z)).toBeCloseTo(1);
  });

  it('comes closer exploring and pulls back for a boss, on every layout', () => {
    for (const [layout, aspect] of [
      ['column', PHONE],
      ['sideways', 1 / PHONE],
      ['wide', 820 / 1180],
      ['docked', DESKTOP],
    ] as const) {
      const explore = distanceFor('explore', layout, aspect);
      const wake = distanceFor('wake', layout, aspect);
      const boss = distanceFor('boss', layout, aspect);
      expect(explore).toBeLessThan(wake);
      expect(wake).toBeLessThan(boss);
      expect(explore).toBeGreaterThan(20);
      expect(boss).toBeLessThan(160);
    }
    // An upright phone is held by its width: it stands further back than a desktop.
    expect(distanceFor('wake', 'column', PHONE)).toBeGreaterThan(distanceFor('wake', 'docked', DESKTOP));
  });

  it('holds the Wake close enough on an upright phone that the Wayfarer reads (≥ 40 px tall)', () => {
    for (const [w, h] of [
      [390, 844],
      [360, 640],
    ] as const) {
      const d = distanceFor('wake', 'column', w / h);
      const viewHeight = 2 * d * Math.tan((FOV * Math.PI) / 360);
      // A 1.8 m figure standing upright, seen 50° from above.
      const px = (1.8 * Math.cos(PITCH) * h) / viewHeight;
      expect(px).toBeGreaterThanOrEqual(40);
      // …and still holds more than the Wayfarer's surroundings across: 10 m of ground at least.
      expect(viewHeight * (w / h)).toBeGreaterThanOrEqual(10);
    }
  });

  it('holds the Wake inside it, comes closer out of it, pulls back for a boss', () => {
    expect(frameFor('wake')).toBe('wake');
    for (const band of ['exploring', 'far', 'lost'] as const) expect(frameFor(band)).toBe('explore');
    expect(frameFor('exploring', true)).toBe('boss');
  });

  it('holds less of the Wake on a sideways phone, so the Wayfarer reads (≥ 28 px tall)', () => {
    const [w, h] = [844, 390];
    const d = distanceFor('wake', 'sideways', w / h);
    const viewHeight = 2 * d * Math.tan((FOV * Math.PI) / 360);
    expect((1.8 * Math.cos(PITCH) * h) / viewHeight).toBeGreaterThanOrEqual(28);
  });

  it('leans toward a colossus near enough, never far from the Wayfarer', () => {
    expect(aimPoint({ x: 0, z: 0 }, undefined)).toEqual({ x: 0, z: 0 });
    expect(aimPoint({ x: 0, z: 0 }, { x: 10, z: 0 }).x).toBeCloseTo(3);
    expect(aimPoint({ x: 0, z: 0 }, { x: 25, z: 0 }).x).toBeCloseTo(LEAN_MAX);
    expect(aimPoint({ x: 0, z: 0 }, { x: 50, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});

describe('the rig', () => {
  const focus: Focus = { wayfarer: { x: 4, z: -2 }, frame: 'wake' };

  it('starts on its aim and eases after it', () => {
    const rig = new CameraRig();
    const first = rig.update(1 / 60, focus, 'column', PHONE);
    expect(first.target).toEqual({ x: 4, y: 0, z: -2 });
    expect(first.position.y).toBeCloseTo(first.distance * Math.sin(PITCH));
    const moved = rig.update(1 / 60, { ...focus, wayfarer: { x: 14, z: -2 } }, 'column', PHONE);
    expect(moved.target.x).toBeGreaterThan(4);
    expect(moved.target.x).toBeLessThan(14);
    let pose = moved;
    for (let i = 0; i < 120; i++)
      pose = rig.update(1 / 60, { ...focus, wayfarer: { x: 14, z: -2 } }, 'column', PHONE);
    expect(pose.target.x).toBeCloseTo(14, 2);
  });

  it('eases between frames, or cuts with reduced motion', () => {
    const soft = new CameraRig();
    const cut = new CameraRig({ reducedMotion: true });
    soft.update(1 / 60, focus, 'docked', DESKTOP);
    cut.update(1 / 60, focus, 'docked', DESKTOP);
    const boss = distanceFor('boss', 'docked', DESKTOP);
    const after = { ...focus, frame: 'boss' as const };
    expect(soft.update(1 / 60, after, 'docked', DESKTOP).distance).toBeLessThan(boss - 1);
    expect(cut.update(1 / 60, after, 'docked', DESKTOP).distance).toBeCloseTo(boss);
  });

  it('holds points shown beside the Wayfarer in the boss frame', () => {
    const rig = new CameraRig({ reducedMotion: true });
    rig.update(1 / 60, focus, 'column', PHONE);
    const showing = { ...focus, show: [{ x: 4, z: 10 }] };
    expect(rig.update(1 / 60, showing, 'column', PHONE).distance).toBeCloseTo(
      distanceFor('boss', 'column', PHONE),
    );
    let pose = rig.update(1 / 60, showing, 'column', PHONE);
    for (let i = 0; i < 120; i++) pose = rig.update(1 / 60, showing, 'column', PHONE);
    expect(pose.target.z).toBeCloseTo(4, 2);
    for (let i = 0; i < 120; i++) pose = rig.update(1 / 60, { ...focus, show: [] }, 'column', PHONE);
    expect(pose.target.z).toBeCloseTo(-2, 2);
  });

  it('centres what it shows on the screen, whose axes lie across the world', () => {
    // Three places: the outermost to the left and to the right stand as far from the middle, across the screen.
    const points = [
      { x: 0, z: 0 },
      { x: 9, z: 1 },
      { x: 2, z: 8 },
    ];
    const [first, ...more] = points as [{ x: number; z: number }, ...{ x: number; z: number }[]];
    const middle = middleOf(first, more);
    const across = points.map((q) => (q.z - middle.z - (q.x - middle.x)) / Math.SQRT2);
    expect(Math.max(...across)).toBeCloseTo(-Math.min(...across), 6);
  });

  it("keeps the Wayfarer clear of the frame's edges while points are shown (the stick under it)", () => {
    const d = distanceFor('boss', 'column', PHONE);
    // A boss 40 m up the screen: the middle would leave the Wayfarer at the window's bottom; it stops at KEEP_LOW.
    const wayfarer = { x: 0, z: 0 };
    const far = keepInView({ x: 20 / Math.SQRT2, z: 20 / Math.SQRT2 }, wayfarer, d, 'column', PHONE);
    const tall = 2 * d * Math.tan((FOV * Math.PI) / 360);
    const up = (far.x + far.z) / Math.SQRT2;
    expect(up).toBeLessThan(20);
    expect(0.08 + (up * Math.sin(PITCH)) / tall).toBeCloseTo(KEEP_LOW, 6);
    // Near points are held as they are.
    expect(keepInView({ x: 1, z: 1 }, wayfarer, d, 'column', PHONE)).toEqual({ x: 1, z: 1 });
    // Across: never further aside than the keep share either way.
    const side = keepInView({ x: -30, z: 30 }, wayfarer, d, 'column', PHONE);
    expect(Math.abs((-side.x + side.z) / Math.SQRT2)).toBeLessThan(30 * Math.SQRT2);
  });

  it("is carried along a recall's flight, step for step", () => {
    const soft = new CameraRig();
    const glide = new CameraRig();
    soft.update(1 / 60, focus, 'column', PHONE);
    glide.update(1 / 60, focus, 'column', PHONE);
    const there = { ...focus, wayfarer: { x: 14, z: -2 } };
    const a = soft.update(1 / 60, there, 'column', PHONE).target.x;
    const b = glide.update(1 / 60, { ...there, glide: true }, 'column', PHONE).target.x;
    expect(b).toBeGreaterThan(a);
    expect(b).toBeCloseTo(14, 6);
  });

  it('holds a colossus moment at most 1.5 s, and never while something warns', () => {
    const rig = new CameraRig({ reducedMotion: true });
    rig.update(1 / 60, focus, 'column', PHONE);
    expect(rig.startMoment({ x: 30, z: 30 }, { ...focus, threatened: true })).toBe(false);
    expect(rig.startMoment({ x: 30, z: 30 }, focus, 5)).toBe(true);
    expect(rig.update(1 / 60, focus, 'column', PHONE).target).toEqual({ x: 30, y: 0, z: 30 });
    for (let t = 0; t < MOMENT_MAX; t += 1 / 60) rig.update(1 / 60, focus, 'column', PHONE);
    expect(rig.update(1 / 60, focus, 'column', PHONE).target).toEqual({ x: 4, y: 0, z: -2 });
    rig.startMoment({ x: 30, z: 30 }, focus);
    expect(rig.update(1 / 60, { ...focus, threatened: true }, 'column', PHONE).target.x).toBe(4);
  });
});
