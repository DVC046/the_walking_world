// The Resonance Pulse on screen (card M4.C6, docs/systems/effects.md#growth): its wind-up plays the colossus's `pulse`
// clip (ColossusActor, game/skills/look.ts) and its circle fills teal on the ground (Telegraphs); its `support_fired` sends
// a teal ring and a fainter one behind it spreading from the body out to its radius, and a standing Wayfarer in the wave
// is healed in sight: rings of the core's light rising round it. The lift's wave is the same pulse. Reads the world;
// two batches made once, visible at none.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { fade, HEAL_STEPS, inWave, PULSE_STEPS, pulseRing } from '../../rendering/effects/shots';
import { SCENE } from '../../rendering/palette';
import type { Session } from '../session';
import { disposePieces, flat, makePiece, type Piece, put, show } from '../skills/pieces';

/** Waves drawn at once; the ring starts this far out (m, the body's edge); the second ring trails by these steps. */
const WAVES = 3;
const FROM = 2.5;
const LAG = 7;
/** The heal's rings: how many, how high they rise (m), their radius round the Wayfarer (m). */
const HEAL_RINGS = 3;
const HEAL_RISE = 2.2;
const HEAL_RADIUS = 0.75;

const core = new THREE.Color(SCENE.core);
const teal = new THREE.Color(SCENE.energy);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();

interface Wave {
  at: number;
  x: number;
  z: number;
  radius: number;
}

/** One ring of a wave `lag` steps behind its strike, put in `piece`; whether it is drawn. */
function ring(
  piece: Piece,
  out: { r: number; k: number },
  now: number,
  wave: Wave,
  lag: number,
  colour: THREE.Color,
  k0: number,
): boolean {
  const r = pulseRing(now, wave.at + lag, FROM, wave.radius, out);
  if (r) put(piece, m.compose(p.set(wave.x, 0.08, wave.z), q, s.set(r.r, 1, r.r)), colour, r.k * k0);
  return r !== null;
}

export function Pulse({ session }: { session: Session }) {
  const { world } = session;
  const pieces = useMemo(
    () => ({
      ring: makePiece('pulse-rings', flat(new THREE.RingGeometry(0.93, 1, 64)), WAVES * 2, { glow: true }),
      heal: makePiece('pulse-heals', flat(new THREE.RingGeometry(0.8, 1, 32)), HEAL_RINGS, { glow: true }),
    }),
    [],
  );
  useEffect(() => () => disposePieces([pieces.ring, pieces.heal]), [pieces]);
  const state = useMemo(
    () => ({
      waves: [] as Wave[],
      healAt: -1,
      ring: { r: 0, k: 0 },
    }),
    [],
  );

  useFrame(() => {
    const now = session.now;
    for (const e of session.events) {
      if (e.type !== 'support_fired') continue;
      const sup = world.supports[e.subject ?? -1];
      if (sup?.def.action.kind !== 'pulse' || e.shape?.kind !== 'circle') continue;
      if (state.waves.length >= WAVES) state.waves.shift();
      state.waves.push({ at: e.step, x: e.shape.x, z: e.shape.z, radius: e.shape.radius });
      const w = world.wayfarer;
      if (w.health > 0 && inWave(e.shape, w.x, w.z, world.wayfarerDef.radius)) state.healAt = e.step;
    }
    let waves = 0;
    for (const wave of state.waves) {
      if (ring(pieces.ring, state.ring, now, wave, 0, core, 1)) waves++;
      ring(pieces.ring, state.ring, now, wave, LAG, teal, 0.5);
    }
    // Spent waves go (the oldest first), nothing made per frame.
    while ((state.waves[0]?.at ?? now) + PULSE_STEPS + LAG <= now) state.waves.shift();
    // The heal: rings rising round the Wayfarer, one after another.
    const k = fade(now, state.healAt, HEAL_STEPS);
    let heals = 0;
    if (k > 0) {
      const w = session.view().wayfarer;
      const age = 1 - k;
      for (let i = 0; i < HEAL_RINGS; i++) {
        const t = age * 1.6 - i * 0.25;
        if (t < 0 || t >= 1) continue;
        const r = HEAL_RADIUS * (1 - 0.35 * t);
        put(
          pieces.heal,
          m.compose(p.set(w.x, 0.1 + HEAL_RISE * t, w.z), q, s.set(r, 1, r)),
          core,
          (1 - t) * k,
        );
        heals++;
      }
    }
    show(pieces.ring);
    show(pieces.heal);
    drawn.pulses = waves;
    drawn.heals = heals;
  });

  return (
    <>
      <primitive object={pieces.ring.mesh} />
      <primitive object={pieces.heal.mesh} />
    </>
  );
}
