// The Guardian's Mark on the ground (card M1.C2, docs/game/compendium/effects.md): while it is aimed, a faint ring of
// its reach round the Wayfarer and a preview of where it will fall (snapped to a group as the simulation snaps it,
// the blow's size round it, ember when it would fail); once placed, a teal sigil (a ring and two turning glyphs) and a
// line from the Wayfarer's resonator to it until the colossus strikes; a mark that fails (`support_failed`) an ember
// sign that pops up and fades. Reads the session; never writes the world.
import { useFrame } from '@react-three/fiber';
import { aimMark, frameAim, type InputFrame, markGroupRadius } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { SCENE } from '../../rendering/palette';
import type { Session } from '../session';
import { markBlocked, markShown } from './look';
import { disposePieces, flat, makePiece, type Piece, put, show } from './pieces';

/** Heights over the ground (m), above the warnings (0.04–0.06). */
const Y = 0.08;
/** The sign of a failed mark: its steps, and the steps it pops in over. */
const FAIL_STEPS = 60;
const FAIL_POP = 8;
/** A mark pops in from this scale over `POP` steps; its glyphs turn this much a step. */
const POP_FROM = 1.5;
const POP = 10;
const TURN = 0.035;
/** The line's width (m) and its glow. */
const LINE_W = 0.12;

const teal = new THREE.Color(SCENE.energy);
const bright = new THREE.Color(SCENE.core);
const ember = new THREE.Color(SCENE.ember);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

/** Places a flat piece at (x, z), turned `yaw`, scaled (sx, sz). */
function at(x: number, z: number, yaw: number, sx: number, sz: number, y = Y): THREE.Matrix4 {
  q.setFromAxisAngle(up, yaw);
  return m.compose(p.set(x, y, z), q, s.set(sx, 1, sz));
}

export function MarkEffects({ session, aim }: { session: Session; aim: () => InputFrame | null }) {
  const group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const ring = flat(new THREE.RingGeometry(0.9, 1, 56));
    const glyph = flat(new THREE.RingGeometry(0.52, 0.6, 3));
    const line = flat(new THREE.PlaneGeometry(1, 1)).translate(0, 0, 0.5);
    const dot = flat(new THREE.CircleGeometry(1, 20));
    const bar = flat(new THREE.PlaneGeometry(0.2, 1.5));
    const pieces = {
      ring: makePiece('mark/ring', ring, 4, { glow: true }),
      glyph: makePiece('mark/glyph', glyph, 2, { glow: true }),
      line: makePiece('mark/line', line, 2, { glow: true }),
      dot: makePiece('mark/dot', dot, 2, { glow: true }),
      bar: makePiece('mark/bar', bar, 2, { glow: true }),
    } satisfies Record<string, Piece>;
    return { pieces, failedAt: -1, fx: 0, fz: 0 };
  }, []);

  useEffect(() => {
    const g = group.current;
    const list = Object.values(made.pieces);
    for (const piece of list) g?.add(piece.mesh);
    return () => disposePieces(list);
  }, [made]);

  useFrame(() => {
    const { world, now } = session;
    const { ring, glyph, line, dot, bar } = made.pieces;
    for (const e of session.events) {
      if (e.type !== 'support_failed') continue;
      made.failedAt = e.step;
      made.fx = e.x;
      made.fz = e.z;
    }
    const w = session.view().wayfarer;
    const radius = markGroupRadius(world);
    const skills = world.skills;
    let shown = 0;

    // Aiming: its reach round the Wayfarer, where it will fall, a dot where the thumb or the cursor points.
    const frame = aim();
    if (frame) {
      const blocked = markBlocked(world);
      const colour = blocked ? ember : teal;
      const range = skills.mark.action.range;
      put(ring, at(w.x, w.z, 0, range, range), colour, 0.22);
      const target = aimMark(world, skills, frame, world.hollow.table);
      put(ring, at(target.x, target.z, 0, radius, radius), colour, 0.8);
      put(dot, at(target.x, target.z, 0, 0.22, 0.22), colour, 0.9);
      const dx = target.x - w.x;
      const dz = target.z - w.z;
      put(line, at(w.x, w.z, Math.atan2(dx, dz), LINE_W, Math.hypot(dx, dz)), colour, 0.45);
      if (frame.ax !== 0 || frame.ay !== 0) {
        const off = frameAim(frame);
        const len = Math.hypot(off.x, off.z);
        const k = len > range ? range / len : 1;
        put(dot, at(w.x + off.x * k, w.z + off.z * k, 0, 0.12, 0.12), colour, 0.6);
      }
      shown++;
    }

    // Placed: the sigil and the line until the strike.
    if (markShown(skills, made.failedAt, now)) {
      const since = Math.max(0, now - skills.markAt);
      const pop = since < POP ? POP_FROM + (1 - POP_FROM) * (since / POP) : 1;
      const r = radius * pop;
      const beat = 0.75 + 0.25 * Math.sin(since * 0.25);
      put(ring, at(skills.markX, skills.markZ, 0, r, r), bright, beat);
      put(glyph, at(skills.markX, skills.markZ, since * TURN, r, r), teal, beat);
      put(glyph, at(skills.markX, skills.markZ, Math.PI - since * TURN * 0.7, r * 0.7, r * 0.7), teal, beat);
      const dx = skills.markX - w.x;
      const dz = skills.markZ - w.z;
      put(line, at(w.x, w.z, Math.atan2(dx, dz), LINE_W, Math.hypot(dx, dz)), teal, 0.6 * beat);
      shown++;
    }

    // Failed: a crossed ember ring that pops up and fades.
    const failed = now - made.failedAt;
    if (made.failedAt >= 0 && failed >= -1 && failed < FAIL_STEPS) {
      const k = Math.max(0, failed);
      const pop = k < FAIL_POP ? 0.6 + 0.4 * (k / FAIL_POP) : 1;
      const fade = k < FAIL_STEPS / 2 ? 1 : 1 - (k - FAIL_STEPS / 2) / (FAIL_STEPS / 2);
      const y = Y + 0.02 * k;
      const r = 0.9 * pop;
      put(ring, at(made.fx, made.fz, 0, r, r, y), ember, fade);
      put(bar, at(made.fx, made.fz, Math.PI / 4, pop, pop, y), ember, fade);
      put(bar, at(made.fx, made.fz, -Math.PI / 4, pop, pop, y), ember, fade);
      shown++;
    }

    for (const piece of [ring, glyph, line, dot, bar]) show(piece);
    drawn.marks = shown;
  });

  return <group ref={group} name="mark" />;
}
