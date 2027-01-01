// The Wake and the way back on the ground (card M2.C1, docs/game/compendium/effects.md): the Guardian's Wake as a faint
// teal ring round the colossus, brighter for a moment when the Wayfarer crosses its edge; the colossus's route ahead as
// faint dashes for a few seconds after leaving the Wake (and while outside it in a quiet phase); the recall's tether
// from the Wayfarer to the colossus while it is held, and after the pull a streak from where it stood to where it
// landed with a ring there. Reads the session (look.ts); never writes the world.
import { useFrame } from '@react-three/fiber';
import { poseAt, RECALL_HOLD } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { SCENE } from '../../rendering/palette';
import type { Session } from '../session';
import { disposePieces, flat, makePiece, type Piece, put, ringOf, show } from '../skills/pieces';
import {
  makeCrossings,
  noteCrossings,
  PULL_STEPS,
  quietPhase,
  RECALL_FLIGHT,
  ROUTE_AHEAD,
  ROUTE_DASH,
  ringGlow,
  routeShown,
} from './look';

/** Heights over the ground (m): the ring under the warnings (0.04–0.06), the tether over them. */
const RING_Y = 0.025;
const ROUTE_Y = 0.03;
const TETHER_Y = 0.07;
/** The ring's width as a share of its radius; the route's dash (m); the tether's width (m). */
const RING_WIDTH = 0.03;
const DASH_W = 0.5;
const DASH_L = 1.9;
const TETHER_W = 0.34;
/** The route's brightness when whole, and the tether's at a full hold. */
const ROUTE_K = 0.45;
const TETHER_K = 0.7;
/** The landing ring after a pull grows from this radius to this (m). */
const LAND_FROM = 0.6;
const LAND_TO = 2.2;

const teal = new THREE.Color(SCENE.energy);
const bright = new THREE.Color(SCENE.core);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

function at(x: number, z: number, yaw: number, sx: number, sz: number, y: number): THREE.Matrix4 {
  q.setFromAxisAngle(up, yaw);
  return m.compose(p.set(x, y, z), q, s.set(sx, 1, sz));
}

export function WakeEffects({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const ring = ringOf(1 - RING_WIDTH);
    const dash = flat(new THREE.PlaneGeometry(DASH_W, DASH_L));
    const line = flat(new THREE.PlaneGeometry(1, 1)).translate(0, 0, 0.5);
    const landing = ringOf(0.55);
    const pieces = {
      ring: makePiece('wake/ring', ring, 1, { glow: true, look: 'line', order: 2 }),
      dash: makePiece('wake/route', dash, Math.ceil(ROUTE_AHEAD / ROUTE_DASH) + 1, {
        glow: true,
        look: 'beam',
        order: 2,
      }),
      line: makePiece('wake/tether', line, 2, { glow: true, look: 'beam' }),
      landing: makePiece('wake/landing', landing, 1, { glow: true, look: 'band' }),
    } satisfies Record<string, Piece>;
    // The Wayfarer as drawn last frame: where a recall's streak starts.
    return {
      pieces,
      crossings: makeCrossings(),
      fromX: 0,
      fromZ: 0,
      lastX: 0,
      lastZ: 0,
      pose: { x: 0, z: 0, heading: 0 },
    };
  }, []);

  useEffect(() => {
    const g = group.current;
    const list = Object.values(made.pieces);
    for (const piece of list) g?.add(piece.mesh);
    return () => disposePieces(list);
  }, [made]);

  useFrame(() => {
    const { world, now } = session;
    const { ring, dash, line, landing } = made.pieces;
    const c = made.crossings;
    const pulled = c.pulledAt;
    noteCrossings(c, session.events);
    if (c.pulledAt !== pulled) {
      made.fromX = made.lastX;
      made.fromZ = made.lastZ;
    }
    const v = session.view();
    const w = v.wayfarer;
    const col = v.colossus;
    const wake = world.colossusDef.wake;

    // The Wake's ring round the colossus's centre.
    const glow = ringGlow(now, c.crossedAt);
    put(ring, at(col.x, col.z, 0, wake.radius, wake.radius, RING_Y), glow > 0.5 ? bright : teal, glow);
    drawn.ring = glow;

    // The route ahead, from the colossus on along its path.
    const outside = world.wake.band !== 'wake';
    const shown = world.ended ? 0 : routeShown(now, c.leftAt, outside && quietPhase(world));
    if (shown > 0) {
      const path = world.colossusPath;
      const from = Math.ceil(col.distance / ROUTE_DASH) * ROUTE_DASH + ROUTE_DASH;
      const to = Math.min(path.length, col.distance + ROUTE_AHEAD);
      for (let d = from; d <= to; d += ROUTE_DASH) {
        const pose = poseAt(path, d, made.pose);
        // Fainter toward its far end.
        const k = ROUTE_K * shown * (1 - 0.6 * ((d - col.distance) / ROUTE_AHEAD));
        put(dash, at(pose.x, pose.z, pose.heading, 1, 1, ROUTE_Y), teal, k);
      }
    }

    // The recall's tether while held: from the Wayfarer to the colossus, brighter as the hold fills.
    const hold = world.recall.progress;
    if (hold > 0 && outside) {
      const k = TETHER_K * Math.min(1, hold / RECALL_HOLD + 0.2);
      const dx = col.x - w.x;
      const dz = col.z - w.z;
      put(line, at(w.x, w.z, Math.atan2(dx, dz), TETHER_W, Math.hypot(dx, dz), TETHER_Y), teal, k);
    }
    // After a pull: the streak drawn behind the Wayfarer as it flies (session.ts), then a ring where it landed, fading.
    const since = now - c.pulledAt;
    if (c.pulledAt >= 0 && since >= -1 && since < RECALL_FLIGHT + PULL_STEPS) {
      const flying = since < RECALL_FLIGHT;
      const t = flying ? 0 : (since - RECALL_FLIGHT) / PULL_STEPS;
      const fade = 1 - t;
      const tx = flying ? w.x : c.px;
      const tz = flying ? w.z : c.pz;
      const dx = tx - made.fromX;
      const dz = tz - made.fromZ;
      put(
        line,
        at(made.fromX, made.fromZ, Math.atan2(dx, dz), TETHER_W * 2, Math.hypot(dx, dz), TETHER_Y),
        bright,
        fade,
      );
      if (!flying) {
        const r = LAND_FROM + (LAND_TO - LAND_FROM) * t;
        put(landing, at(c.px, c.pz, 0, r, r, TETHER_Y), bright, fade);
      }
    }
    made.lastX = w.x;
    made.lastZ = w.z;

    show(ring);
    drawn.route = show(dash);
    drawn.tether = show(line);
    show(landing);
  });

  return <group ref={group} name="wake" />;
}
