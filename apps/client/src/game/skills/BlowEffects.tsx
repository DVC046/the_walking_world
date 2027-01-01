// The colossus's blows and the skills' traces (card M1.C2, docs/game/compendium/effects.md): Groundbreaker's fists
// glowing through its wind-up, then its impact (a white-teal flash, a shock ring out to its radius, debris and dust thrown up,
// the ground broken under it, its cracks cooling from the core's light to black; Cracks.ts, a heavy camera shake); the sweep's dust rolling outward along its strip; a teal streak
// along each dash. The wind-up's ring on the ground is the warnings' (rendering/effects/Telegraphs.tsx). Times are in
// steps of the drawn time (`session.now`), so a pause holds them; the debris and dust fly by the frame's time.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn, scatter } from '../../rendering/effects/feed';
import { ParticlePool } from '../../rendering/effects/pool';
import { puff } from '../../rendering/effects/smoke';
import { SCENE } from '../../rendering/palette';
import { shakes } from '../../settings/settings';
import { reducedMotion } from '../GameCanvas';
import type { Session } from '../session';
import { makeCracks } from './cracks';
import { shakeAmp, shakeOffset } from './look';
import { disposePieces, flat, makePiece, type Piece, put, ringOf, show } from './pieces';

/** Impacts, craters and streaks drawn at once (older ones give way). */
const IMPACTS = 3;
const DEBRIS = 72;
/** Steps: the flash, the shock ring, a crater's life and its shrinking end, a dash streak. */
const FLASH = 16;
const SHOCK = 26;
const CRATER = 420;
const CRATER_END = 120;
/** The cracks' light cools over these steps. */
const CRATER_HOT = 150;
const STREAK = 20;
/** Debris a slam throws, dust puffs a sweep raises. */
const CHUNKS = 22;
const PUFFS = 20;
const PLUMES = 16;
/** The shakes (m at the blow, s, Hz) and the distance they fade out over (m); never with reduced motion. */
const SLAM_SHAKE = { amp: 0.42, seconds: 0.55, hz: 11 };
const SWEEP_SHAKE = { amp: 0.14, seconds: 0.35, hz: 13 };
const SHAKE_RANGE = 36;

/** The radius of the arms' blow at a siege's rocks (m): the prop's width, its boulders under it. */
const ROCK_BLOW = 3.5;
const white = new THREE.Color(SCENE.core).lerp(new THREE.Color(0xffffff), 0.5);
const teal = new THREE.Color(SCENE.energy);
const rubble = new THREE.Color(SCENE.stoneDark);
const dusty = new THREE.Color(SCENE.ruin);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

function at(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number) {
  q.setFromAxisAngle(up, yaw);
  return m.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
}

interface Blow {
  at: number;
  x: number;
  z: number;
  radius: number;
}

interface Streak {
  at: number;
  x: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
}

export function BlowEffects({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((st) => st.camera);
  const scene = useThree((st) => st.scene);
  const still = useMemo(reducedMotion, []);
  const made = useMemo(() => {
    const pieces = {
      flash: makePiece('blow/flash', flat(new THREE.CircleGeometry(1, 40)), IMPACTS, {
        glow: true,
        look: 'disc',
      }),
      shock: makePiece('blow/shock', ringOf(0.55), IMPACTS, { glow: true, look: 'band' }),
      streak: makePiece('blow/streak', flat(new THREE.PlaneGeometry(1, 1)).translate(0, 0, 0.5), IMPACTS, {
        glow: true,
        look: 'streak',
      }),
      fist: makePiece('blow/fist', new THREE.IcosahedronGeometry(1, 2), 4, { glow: true, look: 'orb' }),
      debris: makePiece('blow/debris', new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), DEBRIS, { glow: false }),
    } satisfies Record<string, Piece>;
    return {
      pieces,
      cracks: makeCracks(IMPACTS),
      blows: [] as Blow[],
      streaks: [] as Streak[],
      debris: new ParticlePool(DEBRIS),
      /** Per support: the step its wind-up began and its steps (−1: none). */
      charged: [] as { at: number; steps: number }[],
      fists: [] as THREE.Object3D[],
      shake: { age: Number.POSITIVE_INFINITY, amp: 0, seconds: 1, hz: 10 },
    };
  }, []);

  useEffect(() => {
    const g = group.current;
    const list = Object.values(made.pieces);
    for (const piece of list) g?.add(piece.mesh);
    g?.add(made.cracks.mesh);
    return () => {
      disposePieces(list);
      made.cracks.dispose();
    };
  }, [made]);

  const shakeFrom = (x: number, z: number, kind: typeof SLAM_SHAKE) => {
    if (still || !shakes()) return;
    const w = session.view().wayfarer;
    const amp = shakeAmp(kind.amp, Math.hypot(x - w.x, z - w.z), SHAKE_RANGE);
    if (amp <= 0) return;
    const sh = made.shake;
    const left = sh.age < sh.seconds ? sh.amp * (1 - sh.age / sh.seconds) ** 2 : 0;
    if (amp >= left) made.shake = { age: 0, amp, seconds: kind.seconds, hz: kind.hz };
  };

  /** A slam's blow at (x, z): the flash, the shock ring and crater to radius `r`, debris thrown out, the shake. */
  const slamAt = (at: number, x: number, z: number, r: number, seed: number) => {
    made.blows.push({ at, x, z, radius: r });
    if (made.blows.length > IMPACTS) made.blows.shift();
    for (let k = 0; k < CHUNKS; k++) {
      const a = scatter(seed + k) * Math.PI * 2;
      const out = 2 + scatter(seed + k + 13) * 4;
      const from = r * 0.6 * scatter(seed + k + 29);
      made.debris.spawn(
        x + Math.sin(a) * from,
        0.2,
        z + Math.cos(a) * from,
        Math.sin(a) * out,
        4 + scatter(seed + k + 41) * 5,
        Math.cos(a) * out,
        0.9 + 0.5 * scatter(seed + k + 53),
        0.18 + 0.3 * scatter(seed + k + 67),
      );
    }
    // The dust: a wall of it rolling out with the ring, and a plume over the blow.
    for (let k = 0; k < PLUMES; k++) {
      const a = ((k + scatter(seed + k + 83)) / PLUMES) * Math.PI * 2;
      const plume = k % 4 === 0;
      const out = plume ? 0.5 : r * (1.3 + 0.7 * scatter(seed + k + 97));
      const from = plume ? 0.2 : r * 0.35;
      puff(
        x + Math.sin(a) * from,
        plume ? 1 : 0.5,
        z + Math.cos(a) * from,
        Math.sin(a) * out,
        plume ? 2.2 : 0.5,
        Math.cos(a) * out,
        1.3 + 0.8 * scatter(seed + k + 101),
        1.1 + 0.7 * scatter(seed + k + 113),
        plume ? 0.6 : 0.5,
      );
    }
    shakeFrom(x, z, SLAM_SHAKE);
  };

  useFrame((_, delta) => {
    const { world, now } = session;
    const { flash, shock, streak, fist, debris } = made.pieces;
    const dt = session.paused ? 0 : Math.min(delta, 0.1);

    for (const e of session.events) {
      if (e.type === 'support_charged') {
        made.charged[e.subject ?? -1] = { at: e.step, steps: Math.max(1, e.amount ?? 1) };
      } else if (e.type === 'support_fired' || e.type === 'support_failed') {
        const i = e.subject ?? -1;
        if (made.charged[i]) made.charged[i] = { at: -1, steps: 1 };
        const sup = world.supports[i];
        if (e.type === 'support_failed' || !sup || !e.shape) continue;
        const seed = e.step * 31 + i;
        if (sup.def.action.kind === 'slam' && (e.shape.kind === 'circle' || e.shape.kind === 'ring')) {
          slamAt(e.step, e.x, e.z, e.shape.radius, seed);
        } else if (sup.def.action.kind === 'sweep' && e.shape.kind === 'line') {
          const sh = e.shape;
          const ox = sup.pushX;
          const oz = sup.pushZ;
          for (let k = 0; k < PUFFS; k++) {
            const along = (k + scatter(seed + k)) / PUFFS;
            const across = scatter(seed + k + 7) * sh.width;
            const out = 1.5 + scatter(seed + k + 19) * 2.5;
            puff(
              sh.x + sh.dx * sh.length * along + ox * across,
              0.3,
              sh.z + sh.dz * sh.length * along + oz * across,
              ox * out,
              0.6 + scatter(seed + k + 37) * 0.8,
              oz * out,
              1 + 0.6 * scatter(seed + k + 47),
              0.9 + 0.6 * scatter(seed + k + 59),
              0.45,
            );
          }
          shakeFrom(e.x, e.z, SWEEP_SHAKE);
        }
      } else if (e.type === 'obstacle_struck') {
        // The arms' blow at the rocks of a siege (card M3.C3): the slam's look where the fists land.
        slamAt(e.step, e.x, e.z, ROCK_BLOW, e.step * 31 + 7);
      } else if (e.type === 'skill_used' && e.ref === world.skills.dash.id) {
        const d = world.skills.dash.action;
        made.streaks.push({
          at: e.step,
          x: e.x,
          z: e.z,
          dx: world.skills.dashX,
          dz: world.skills.dashZ,
          length: d.distance,
        });
        if (made.streaks.length > IMPACTS) made.streaks.shift();
        // Ash kicked up where it set off.
        for (let k = 0; k < 5; k++) {
          const a = scatter(e.step + k) - 0.5;
          puff(
            e.x + world.skills.dashX * k * 0.4,
            0.25,
            e.z + world.skills.dashZ * k * 0.4,
            -world.skills.dashX * 0.8 + world.skills.dashZ * a * 2,
            0.4,
            -world.skills.dashZ * 0.8 - world.skills.dashX * a * 2,
            0.6 + 0.3 * scatter(e.step + k + 9),
            0.5,
            0.4,
          );
        }
      }
    }

    // Impacts: the flash, the shock ring running out past the radius, the crater.
    for (const b of made.blows) {
      const age = now - b.at;
      if (age < 0) continue;
      if (age < FLASH) {
        const k = 1 - age / FLASH;
        put(flash, at(b.x, 0.1, b.z, 0, b.radius * 0.95, 1, b.radius * 0.95), white, 0.6 * k ** 3);
      }
      if (age < SHOCK) {
        const k = age / SHOCK;
        const r = b.radius * (0.25 + 0.95 * (1 - (1 - k) ** 3));
        put(shock, at(b.x, 0.12, b.z, 0, r, 1, r), white, 1 - k);
      }
      if (age < CRATER) {
        const end = Math.min(1, (CRATER - age) / CRATER_END);
        made.cracks.put(b.x, b.z, b.at * 0.7, b.radius * 1.15, Math.max(0, 1 - age / CRATER_HOT) ** 1.6, end);
      }
    }
    while (made.blows.length && now - (made.blows[0] as Blow).at >= CRATER) made.blows.shift();

    // Dash streaks: a teal stripe from where it began along its way, fading.
    for (const st of made.streaks) {
      const age = now - st.at;
      if (age < 0 || age >= STREAK) continue;
      const k = 1 - age / STREAK;
      put(streak, at(st.x, 0.35, st.z, Math.atan2(st.dx, st.dz), 0.9 * k + 0.2, 1, st.length), teal, 1.3 * k);
    }

    // Fists glowing through a slam's wind-up (the asset's `arm_l` / `arm_r` sockets ride the fists).
    for (let i = 0; i < world.supports.length; i++) {
      const sup = world.supports[i];
      const c = made.charged[i];
      if (!sup || !c || c.at < 0 || sup.windup <= 0 || sup.def.action.kind !== 'slam') continue;
      if (made.fists.length === 0) {
        const body = scene.getObjectByName('colossus');
        for (const name of ['arm_l', 'arm_r']) {
          const node = body?.getObjectByName(name);
          if (node) made.fists.push(node);
        }
      }
      const k = Math.min(1, Math.max(0, (now - c.at) / c.steps));
      for (const node of made.fists) {
        node.getWorldPosition(p);
        const r = 1.1 + 0.7 * k;
        put(fist, at(p.x, p.y, p.z, 0, r, r, r), teal, 0.1 + 0.28 * k);
      }
    }

    // Debris.
    made.debris.update(dt, 14, 0.6);
    for (let i = 0; i < made.debris.capacity; i++) {
      if ((made.debris.life[i] ?? 0) === 0) continue;
      const sz = (made.debris.size[i] ?? 0) * (1 - made.debris.done(i) ** 3);
      const spin = (made.debris.age[i] ?? 0) * 6 + i;
      q.setFromAxisAngle(p.set(0.6, 0.8, 0).normalize(), spin);
      m.compose(
        p.set(made.debris.x[i] ?? 0, made.debris.y[i] ?? 0, made.debris.z[i] ?? 0),
        q,
        // Slabs and splinters, no two alike.
        s.set(
          sz * (0.6 + 0.9 * scatter(i * 3)),
          sz * (0.35 + 0.6 * scatter(i * 3 + 1)),
          sz * (0.7 + 0.8 * scatter(i * 3 + 2)),
        ),
      );
      put(debris, m, i % 3 === 0 ? dusty : rubble);
    }

    // The shake, after the camera has taken its place this frame.
    const sh = made.shake;
    if (sh.age < sh.seconds) {
      sh.age += dt;
      camera.position.y += shakeOffset(sh.age, sh.amp, sh.seconds, sh.hz);
      camera.position.x += 0.5 * shakeOffset(sh.age, sh.amp, sh.seconds, sh.hz * 0.7);
    }

    let n = 0;
    for (const piece of [flash, shock, streak, debris]) n += show(piece);
    n += made.cracks.show();
    drawn.blows = n;
    drawn.fists = show(fist);
  });

  return <group ref={group} name="blows" />;
}
