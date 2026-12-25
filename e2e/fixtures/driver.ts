// The GameDriver (docs/systems/testing.md#the-gamedriver): drives the game for a spec through the
// page and reads it through the dev handle `window.__game`. It plays (M0.D3) through real input of its project, the
// floating stick by touch or the keys, never by calling the engine, and waits on steps, never on time. A run it
// played replays in Node (`replayInNode`) to compare the hashes, with the dev panel's cheats when it used them (`spawn`).
// It grows with the game: the Mark (`mark`), events (`waitFor`), the boon choice.
import type { CDPSession, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { tsImport } from 'tsx/esm/api';

export interface RendererInfo {
  /** `webgpu`, `webgl2`, or `none` when no context could be made. */
  backend: string;
  frames: number;
}

/** The game canvas's numbers (apps/client/src/rendering/perf/stats.ts). */
export interface PerfInfo {
  frames: number;
  frameMs: number;
  worstMs: number;
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  budget: number;
}

/** The session in brief, as the dev handle's `play()` gives it (apps/client/src/game/session.ts `Projection`). */
export interface PlayState {
  map: {
    id: string;
    width: number;
    height: number;
    start: MapPoint;
    route: MapPoint[];
    length: number;
  };
  step: number;
  wayfarer: MapPoint & { facing: number };
  colossus: MapPoint & { heading: number; distance: number; arrived: boolean };
  /** The Wayfarer's distance band (card M2.C1): `wake`, `exploring`, `far` or `lost`. */
  band: string;
  /** The recall: offered, the hold 0 to 1, the steps of rest left, the recalls this map. */
  recall: { offered: boolean; hold: number; cooldown: number; count: number };
  /** The map's sites (card M2.C3): the discovery, where it stands, found, the channel held so far (steps). */
  sites: (MapPoint & { discovery: string; found: boolean; progress: number })[];
  /** What the Interact button offers and the channel's share. */
  interact: { offered: 'site' | 'relic' | null; hold: number };
  /** The last site found and what it gave (text keys), or null. */
  discovery: { id: string; name: string; at: number; rewards: { key: string }[] } | null;
  ended: boolean;
  paused: boolean;
  logged: number;
  dropped: number;
}

export interface MapPoint {
  x: number;
  z: number;
}

/** A run as the browser holds it: its input log as text and the hash of its world, read at the same step. */
export interface PlayedLog {
  text: string;
  hash: string;
  step: number;
  /** The dev panel's cheats used so far (`c1 …`, apps/client/src/dev/cheats.ts): `c1` alone for none. */
  cheats: string;
}

export interface MoveOptions {
  /** Arrived within this many metres: the input is let go (default 1). */
  within?: number;
  /**
   * Give up after this many steps and return still holding the input, so the next `moveTo` steers on without a
   * stop (a moving target). Without it, a walk that has not arrived after `MOVE_LIMIT` steps throws.
   */
  steps?: number;
}

/** The longest `moveTo` without a budget of its own: a minute of steps. */
export const MOVE_LIMIT = 3600;

/** The follow camera's yaw (apps/client/src/rendering/camera/framing.ts `YAW`): north is up-right on screen. */
const YAW = (5 * Math.PI) / 4;
/** The floating stick's reach in px (apps/client/src/input/tuning.ts `stickRadius`): held just inside it. */
const STICK_HOLD = 52;
/** A key direction is held when the way's share along it passes this (eight directions, 22.5° each side). */
const KEY_SHARE = 0.38;

type Handle = {
  play(): PlayState | null;
  log(): string | null;
  hash(): string | null;
  dev: { cheats(): string | null; seen(): Record<string, number> | null };
};

/** The longest `waitFor` without a budget of its own: ten seconds of steps. */
export const WAIT_LIMIT = 600;

export interface OpenOptions {
  /** Development screens and switches: `gallery`, `lang=qps`, `gl=webgl2`. */
  query?: string;
}

export class GameDriver {
  private readonly page: Page;
  private readonly gl: 'auto' | 'webgl2';
  /** Moves by the floating stick (touch projects) or by the keys (the desktop). */
  private readonly touch: boolean;
  /** What `play` opened, for `replayInNode`. */
  private sample = '';
  private seed = '';
  private layout: 'fixed' | 'seeded' = 'fixed';
  /** The input held now: the keys down, or the stick's origin and where the finger is. */
  private keys: string[] = [];
  private stick: { cdp: CDPSession; from: { x: number; y: number }; at: { x: number; y: number } } | null =
    null;

  constructor(page: Page, gl: 'auto' | 'webgl2' = 'auto', touch = false) {
    this.page = page;
    this.gl = gl;
    this.touch = touch;
  }

  /** Opens the client and waits for the shell to be on screen. */
  async open(options: OpenOptions = {}): Promise<void> {
    const query = [options.query, this.gl === 'webgl2' ? 'gl=webgl2' : ''].filter(Boolean).join('&');
    await this.page.goto(query ? `/?${query}` : '/');
    await expect(this.page.locator('[data-screen]')).toBeVisible();
  }

  /** The screen the flow store shows (`title`, `settings`, `gallery` …). */
  async screen(): Promise<string> {
    return (await this.page.locator('[data-screen]').getAttribute('data-screen')) ?? '';
  }

  /**
   * The title's renderer probe, once it has drawn a few frames (so a screenshot taken next shows the
   * scene), or once it has found no 3D context at all. With reduced motion the scene renders on
   * demand and draws once: one frame is all there will be.
   */
  async renderer(): Promise<RendererInfo> {
    await this.page.waitForFunction(
      () => {
        const handle = (window as unknown as { __game?: { renderer(): { frames: number; backend: string } } })
          .__game;
        const probe = handle?.renderer();
        const enough = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 3;
        return (
          probe !== undefined &&
          (probe.backend === 'none' || (probe.backend !== 'pending' && probe.frames >= enough))
        );
      },
      undefined,
      { timeout: 30_000 },
    );
    return this.page.evaluate(() =>
      (window as unknown as { __game: { renderer(): RendererInfo } }).__game.renderer(),
    );
  }

  /** The game canvas's numbers, once it has drawn `frames` more frames than when asked (steps, not time). */
  async perf(frames = 60): Promise<PerfInfo> {
    const read = () =>
      this.page.evaluate(() => (window as unknown as { __game: { perf(): PerfInfo } }).__game.perf());
    const from = (await read()).frames;
    await this.page.waitForFunction(
      (target) => (window as unknown as { __game: { perf(): PerfInfo } }).__game.perf().frames >= target,
      from + frames,
      { timeout: 30_000 },
    );
    return read();
  }

  /**
   * A session on the sample `?play=<sample>` (game/sample.ts: `causeway`, or a map's id) on `seed`, once it has
   * stepped: its first state. A map's layout is the fixed one the specs walk unless `layout` asks for the seed's.
   */
  async play(sample = 'causeway', seed = 'e2e', layout: 'fixed' | 'seeded' = 'fixed'): Promise<PlayState> {
    this.sample = sample;
    this.seed = seed;
    this.layout = layout;
    await this.open({ query: `${new URLSearchParams({ play: sample, seed, layout })}` });
    expect(await this.screen()).toBe('play');
    // The session starts once the screen has its canvas: wait for its first step.
    await this.page.waitForFunction(
      () => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= 1,
      undefined,
      { timeout: 30_000 },
    );
    return this.state();
  }

  /** The session now (throws off the play screen). */
  async state(): Promise<PlayState> {
    const now = await this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.play());
    if (!now) throw new Error('no session on screen');
    return now;
  }

  /** The state once the session has run `n` more steps (a slow machine walks as far as a fast one). */
  async steps(n: number): Promise<PlayState> {
    const from = (await this.state()).step;
    await this.page.waitForFunction(
      (target) => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= target,
      from + n,
      { timeout: 20_000 },
    );
    return this.state();
  }

  /** The run's input log and its world's hash, read in one go (no step falls between them). */
  async log(): Promise<PlayedLog> {
    const read = await this.page.evaluate(() => {
      const game = (window as unknown as { __game: Handle }).__game;
      return { text: game.log(), hash: game.hash(), step: game.play()?.step ?? 0, cheats: game.dev.cheats() };
    });
    if (read.text === null || read.hash === null) throw new Error('no session on screen');
    return { text: read.text, hash: read.hash, step: read.step, cheats: read.cheats ?? 'c1' };
  }

  /**
   * Presses the Mark on its button as the project does (a tap on touch; by mouse a click arms it and a second click
   * on the button marks the best group) and returns once it is placed (`mark_placed`). The colossus answers after
   * its wind-up: `waitFor('support_fired')`.
   */
  async mark(): Promise<PlayState> {
    const base = await this.seen('mark_placed');
    const button = this.page.getByTestId('skill-mark');
    if (this.touch) await button.tap();
    else {
      await button.click();
      await expect(button).toHaveAttribute('data-look', 'armed');
      await button.click();
    }
    return this.after('mark_placed', base, 60);
  }

  /**
   * The state once the simulation has emitted `event` (a `SimEvent` type: `support_fired`, `hollow_died` …) after
   * this call, within `steps` steps; throws if it has not. Events are counted by the dev panel's layer
   * (apps/client/src/dev/cheats.ts), one step late.
   */
  async waitFor(event: string, steps = WAIT_LIMIT): Promise<PlayState> {
    return this.after(event, await this.seen(event), steps);
  }

  /** How many `event`s the session has emitted so far. */
  private seen(event: string): Promise<number> {
    return this.page.evaluate(
      (type) => (window as unknown as { __game: Handle }).__game.dev.seen()?.[type] ?? 0,
      event,
    );
  }

  /** The state once more than `base` `event`s have been emitted, within `steps` steps from now. */
  private async after(event: string, base: number, steps: number): Promise<PlayState> {
    const until = (await this.state()).step + steps;
    await this.page.waitForFunction(
      ([type, n, last]) => {
        const game = (window as unknown as { __game: Handle }).__game;
        return (game.dev.seen()?.[type] ?? 0) > n || (game.play()?.step ?? 0) >= last;
      },
      [event, base, until] as const,
      { timeout: 60_000 },
    );
    if ((await this.seen(event)) <= base) throw new Error(`waitFor(${event}): not within ${steps} steps`);
    return this.state();
  }

  /**
   * A group of the map's Hollow kind `kind` (an enemy id the map's encounter names) sent by the dev panel, once it
   * has entered the world (the next step). The cheat is recorded: `log()` carries it to `replayInNode`.
   */
  async spawn(kind: string): Promise<PlayState> {
    return this.devAction(`dev-spawn-${kind}`);
  }

  /**
   * One of the dev panel's cheats without arguments (apps/client/src/dev/cheats.ts), once it has taken effect: the core
   * energy full or empty, the Wayfarer's fall. Recorded like `spawn`.
   */
  async cheat(kind: 'energy' | 'drain' | 'fall'): Promise<PlayState> {
    return this.devAction(`dev-${kind}`);
  }

  /**
   * The Wayfarer set down `metres` (50 or 75) from the colossus by the dev panel (the far and lost bands without the
   * walk), once it has. Recorded like `spawn`.
   */
  async away(metres: 50 | 75): Promise<PlayState> {
    return this.devAction(`dev-away-${metres}`);
  }

  /** Opens the dev panel, presses one of its buttons, closes it again, and waits for its cheat to take effect. */
  private async devAction(testId: string): Promise<PlayState> {
    const cheats = () =>
      this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.dev.cheats() ?? '');
    const before = await cheats();
    const open = this.page.getByTestId('dev-open');
    await open.click();
    await this.page.getByTestId(testId).click();
    await open.click();
    await this.page.waitForFunction(
      (was) => ((window as unknown as { __game: Handle }).__game.dev.cheats() ?? '') !== was,
      before,
      { timeout: 20_000 },
    );
    return this.state();
  }

  /**
   * Walks the Wayfarer to (x, z) on the map by the project's input, steering four times a second (sixteen when
   * near), and lets go once within `within` m. With `steps`, returns after that many still holding the input.
   */
  async moveTo(x: number, z: number, options: MoveOptions = {}): Promise<PlayState> {
    const within = options.within ?? 1;
    const budget = options.steps ?? MOVE_LIMIT;
    let now = await this.state();
    const from = now.step;
    for (;;) {
      const dx = x - now.wayfarer.x;
      const dz = z - now.wayfarer.z;
      const d = Math.hypot(dx, dz);
      if (d <= within) {
        await this.release();
        return now;
      }
      if (now.step - from >= budget) {
        if (options.steps !== undefined) return now;
        await this.release();
        throw new Error(`moveTo(${x}, ${z}): still ${d.toFixed(1)} m away after ${budget} steps`);
      }
      await this.steer(dx / d, dz / d);
      now = await this.steps(d < 3 ? 4 : 15);
    }
  }

  /** Lets go of the keys and lifts the finger. */
  async release(): Promise<void> {
    for (const k of this.keys) await this.page.keyboard.up(k);
    this.keys = [];
    if (this.stick) {
      await this.stick.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await this.stick.cdp.detach();
      this.stick = null;
    }
  }

  /**
   * The hash and steps of the played log replayed in Node on the same sample and seed (e2e/fixtures/replay.ts), with
   * the dev panel's cheats when given (`PlayedLog.cheats`).
   */
  async replayInNode(text: string, cheats?: string): Promise<{ hash: string; steps: number }> {
    if (!this.sample) throw new Error('replayInNode before play');
    // tsx loads the game's content (JSON imported without attributes), which Playwright's loader refuses.
    const { replay } = (await tsImport('./replay.ts', import.meta.url)) as typeof import('./replay');
    return replay(this.sample, this.seed, text, cheats, this.layout);
  }

  /** A saved replay file's text (the pause menu's Save a replay) played in Node: its hash and steps. */
  async replayFileInNode(text: string): Promise<{ hash: string; steps: number }> {
    const { replayFile } = (await tsImport('./replay.ts', import.meta.url)) as typeof import('./replay');
    return replayFile(text);
  }

  /** Holds the input that walks the map's direction (dx, dz), a unit vector, on screen. */
  private async steer(dx: number, dz: number): Promise<void> {
    // Screen right is (cos yaw, −sin yaw) on the map, screen down (sin yaw, cos yaw) (apps/client/src/input/view.ts).
    const right = dx * Math.cos(YAW) - dz * Math.sin(YAW);
    const down = dx * Math.sin(YAW) + dz * Math.cos(YAW);
    if (this.touch) return this.hold(right, down);
    const keys: string[] = [];
    if (right > KEY_SHARE) keys.push('KeyD');
    if (right < -KEY_SHARE) keys.push('KeyA');
    if (down > KEY_SHARE) keys.push('KeyS');
    if (down < -KEY_SHARE) keys.push('KeyW');
    for (const k of this.keys) if (!keys.includes(k)) await this.page.keyboard.up(k);
    for (const k of keys) if (!this.keys.includes(k)) await this.page.keyboard.down(k);
    this.keys = keys;
  }

  /** The floating stick: a finger down on the move side of the surface, then held `STICK_HOLD` px the way to go. */
  private async hold(right: number, down: number): Promise<void> {
    if (!this.stick) {
      const box = await this.page.getByTestId('play-surface').boundingBox();
      if (!box) throw new Error('no play surface');
      const from = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.6 };
      const cdp = await this.page.context().newCDPSession(this.page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      this.stick = { cdp, from, at: from };
    }
    const at = {
      x: Math.round(this.stick.from.x + right * STICK_HOLD),
      y: Math.round(this.stick.from.y + down * STICK_HOLD),
    };
    if (at.x === this.stick.at.x && at.y === this.stick.at.y) return;
    await this.stick.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
    this.stick.at = at;
  }
}
