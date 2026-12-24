// A pool of short-lived particles (docs/systems/client.md#combat-on-screen): fixed columns made once, a spawn takes a
// free slot or, when all are taken, the one nearest its end, so a burst never allocates and never grows. No three
// here: the effects (Particles.tsx) draw the live slots by instances and read the columns by reference.

export class ParticlePool {
  readonly capacity: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  /** Seconds lived, and the seconds it lives (0: a free slot). */
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly size: Float32Array;
  /** Live slots: kept so a frame visits the busy part only. */
  live = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    const f = () => new Float32Array(capacity);
    this.x = f();
    this.y = f();
    this.z = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.age = f();
    this.life = f();
    this.size = f();
  }

  /** Starts a particle; returns its slot. */
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) {
    let slot = -1;
    let nearest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.capacity; i++) {
      const left = (this.life[i] ?? 0) - (this.age[i] ?? 0);
      if ((this.life[i] ?? 0) === 0) {
        slot = i;
        break;
      }
      if (left < nearest) {
        nearest = left;
        slot = i;
      }
    }
    if ((this.life[slot] ?? 0) === 0) this.live++;
    this.x[slot] = x;
    this.y[slot] = y;
    this.z[slot] = z;
    this.vx[slot] = vx;
    this.vy[slot] = vy;
    this.vz[slot] = vz;
    this.age[slot] = 0;
    this.life[slot] = Math.max(life, 1e-3);
    this.size[slot] = size;
    return slot;
  }

  /** Moves every live particle by `dt` s under `gravity` (m/s², down) and `drag` (a share of speed lost per s). */
  update(dt: number, gravity: number, drag: number): void {
    if (this.live === 0) return;
    const keep = Math.max(0, 1 - drag * dt);
    for (let i = 0; i < this.capacity; i++) {
      const life = this.life[i] ?? 0;
      if (life === 0) continue;
      const age = (this.age[i] ?? 0) + dt;
      if (age >= life) {
        this.life[i] = 0;
        this.age[i] = 0;
        this.live--;
        continue;
      }
      this.age[i] = age;
      this.vy[i] = ((this.vy[i] ?? 0) - gravity * dt) * keep;
      this.vx[i] = (this.vx[i] ?? 0) * keep;
      this.vz[i] = (this.vz[i] ?? 0) * keep;
      this.x[i] = (this.x[i] ?? 0) + (this.vx[i] ?? 0) * dt;
      this.y[i] = Math.max(0, (this.y[i] ?? 0) + (this.vy[i] ?? 0) * dt);
      this.z[i] = (this.z[i] ?? 0) + (this.vz[i] ?? 0) * dt;
    }
  }

  /** How far through its life slot `i` is, 0 to 1 (1 for a free slot). */
  done(i: number): number {
    const life = this.life[i] ?? 0;
    return life === 0 ? 1 : Math.min(1, (this.age[i] ?? 0) / life);
  }

  clear(): void {
    this.life.fill(0);
    this.age.fill(0);
    this.live = 0;
  }
}
