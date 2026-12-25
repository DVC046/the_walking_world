// The spits and the screams on screen (card M3.C3, docs/systems/effects.md#projectiles): each projectile a violet
// glowing ball (in its owner's mouth through the wind-up, then on its arc) with a trail of fading ghosts, an ember
// ring on its landing circle's edge from its warning's start until it lands, and its end: a violet splash where it
// landed, sparks where a wall or a foot stopped it, a teal flash where the blade cut it. A scream that strikes sends a
// violet wave out to its ring. All by instances in batches made once (game/skills/pieces.ts), visible at none; what to draw: projectiles.ts.
import { useFrame } from '@react-three/fiber';
import type { AttackState } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { disposePieces, flat, makePiece, put, show } from '../../game/skills/pieces';
import { SCENE } from '../palette';
import { type CombatFeed, drawn } from './feed';
import {
  burstFade,
  burstGrow,
  burstPhase,
  type EndLook,
  endLook,
  landingGlow,
  type Point,
  shotAt,
  TRAIL,
  TRAIL_GAP,
} from './projectiles';

/** Balls at once (a world holds a spit per body: the encounter's cap and the guards; past this the rest wait). */
const BALLS = 96;
const ENDS = 32;
const WAVES = 12;
/** The ball's radius (m) and a ghost's at the trail's head. */
const BALL = 0.3;
/** Steps a scream's wave runs out. */
const WAVE_STEPS = 30;
/** Heights over the ground (m): over the warnings' fill (telegraphs at 0.04 and 0.06). */
const RING_Y = 0.08;

const violet = new THREE.Color(SCENE.hollow);
const ember = new THREE.Color(SCENE.ember);
const teal = new THREE.Color(SCENE.energy);
const pale = new THREE.Color(SCENE.hollow).lerp(new THREE.Color(0xffffff), 0.2);
const m = new THREE.Matrix4();
const point: Point = { x: 0, y: 0, z: 0 };

const ball = (x: number, y: number, z: number, r: number) => m.makeScale(r, r, r).setPosition(x, y, z);
const ring = (x: number, z: number, r: number, y = RING_Y) => m.makeScale(r, 1, r).setPosition(x, y, z);

/** The attack of id uid=197609(dvc046) gid=197121 groups=197121 under way (a loop: nothing allocated per frame). */
function attackOf(attacks: readonly AttackState[], id: number): AttackState | undefined {
  for (const a of attacks) if (a.id === id) return a;
  return undefined;
}

interface End {
  at: number;
  x: number;
  z: number;
  look: EndLook;
}

export function SpitEffects({ feed }: { feed: CombatFeed }) {
  const group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const sphere = new THREE.IcosahedronGeometry(1, 1);
    return {
      pieces: {
        balls: makePiece('spit/ball', sphere, BALLS, { glow: true }),
        trail: makePiece('spit/trail', new THREE.IcosahedronGeometry(1, 0), BALLS * TRAIL, { glow: true }),
        rings: makePiece('spit/ring', flat(new THREE.RingGeometry(0.88, 1, 48)), BALLS, {
          glow: true,
          order: 3,
        }),
        ends: makePiece('spit/end', flat(new THREE.RingGeometry(0.6, 1, 32)), ENDS, { glow: true, order: 3 }),
        waves: makePiece('scream/wave', flat(new THREE.RingGeometry(0.9, 1, 64)), WAVES, {
          glow: true,
          order: 3,
        }),
      },
      ends: [] as End[],
    };
  }, []);

  useEffect(() => {
    const g = group.current;
    const list = Object.values(made.pieces);
    for (const piece of list) g?.add(piece.mesh);
    return () => disposePieces(list);
  }, [made]);

  useFrame(() => {
    const { world, now, events } = feed;
    const { balls, trail, rings, ends, waves } = made.pieces;
    for (const e of events) {
      if (e.type !== 'projectile_ended') continue;
      const look = endLook(e.amount ?? -1);
      if (!look) continue;
      made.ends.push({ at: e.step, x: e.x, z: e.z, look });
      if (made.ends.length > ENDS) made.ends.shift();
    }

    // Each spit: its landing ring, the ball, its trail.
    const t = world.projectiles;
    let underWay = 0;
    let flying = 0;
    for (let i = 0; i < t.count; i++) {
      if (t.used[i] !== 1) continue;
      const a = attackOf(world.attacks, t.attack[i] ?? -1);
      const land = t.landAt[i] ?? 0;
      if (a && (a.shape.kind === 'circle' || a.shape.kind === 'ring')) {
        const glow = landingGlow(a.warned, land, now);
        if (glow > 0) put(rings, ring(t.toX[i] ?? 0, t.toZ[i] ?? 0, a.shape.radius), ember, glow);
      }
      if (now >= land || !shotAt(t, i, now, 0, point)) continue;
      underWay++;
      if (now >= (t.launchAt[i] ?? 0)) flying++;
      put(balls, ball(point.x, point.y, point.z, BALL), pale, 0.75);
      for (let k = 1; k <= TRAIL; k++) {
        if (!shotAt(t, i, now, k * TRAIL_GAP, point)) break;
        const f = 1 - k / (TRAIL + 1);
        put(trail, ball(point.x, point.y, point.z, BALL * (0.35 + 0.55 * f)), violet, 0.55 * f);
      }
    }

    // The ends, then each scream's wave out to its ring as it strikes.
    for (const end of made.ends) {
      const k = burstPhase(now - end.at);
      if (k < 0) continue;
      const colour = end.look === 'cut' ? teal : violet;
      const r = (end.look === 'splash' ? 1.4 : 0.7) * (0.3 + 0.7 * burstGrow(k));
      put(ends, ring(end.x, end.z, r, end.look === 'splash' ? RING_Y : 0.6), colour, 1.4 * burstFade(k));
    }
    for (const a of world.attacks) {
      if (a.kind !== 'scream' || !a.struck) continue;
      if (a.shape.kind !== 'circle' && a.shape.kind !== 'ring') continue;
      const k = burstPhase(now - a.strikeAt, WAVE_STEPS);
      if (k < 0) continue;
      put(
        waves,
        ring(a.shape.x, a.shape.z, a.shape.radius * (0.15 + 0.85 * burstGrow(k))),
        violet,
        burstFade(k),
      );
    }

    drawn.projectiles = show(balls);
    show(trail);
    drawn.landings = show(rings);
    show(ends);
    drawn.screams = show(waves);
    drawn.underWay = underWay;
    drawn.flying = flying;
  });

  return <group ref={group} name="projectiles" />;
}
