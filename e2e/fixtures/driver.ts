// The GameDriver (docs/systems/testing.md#the-gamedriver): drives the game for a spec through the
// page and reads it through the dev handle `window.__game`. It plays (M0.D3) through real input of its project, the
// floating stick by touch or the keys, never by calling the engine, and waits on steps, never on time. A run it
// played replays in Node (`replayInNode`) to compare the hashes, with the dev panel's cheats when it used them (`spawn`).
// It grows with the game: the Mark (`mark`), events (`waitFor`), the boon choice; exploration (M2.D2): a site walked to
// round the map's walls (`moveTo(site)`), `interact()` and `recall()` held as the project holds them, god mode.
import type { CDPSession, Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';
import { tsImport } from 'tsx/esm/api';
import { deskLoad } from './desk';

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
  /** How often the sun's shadow is drawn: every frame (1), every other (2), never (0); the frame governor's. */
  shadowEvery: number;
  /** The mean and the slowest simulation step of the last second, in ms (the session's clock). */
  stepMs: number;
  stepWorstMs: number;
  budget: number;
  /** The share of the desk's CPU busy while the frames were drawn (fixtures/desk.ts), 0–1: set by `perf()`. */
  desk?: number;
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
  /** The relic carried (a resource id), or null. */
  carrying: string | null;
  /** The Resonator (card M4.C1): the bar filling, the offers made, the offer standing (its cards), or null. */
  resonator: { into: number; size: number; made: number; offer: { boon: string; rank: number }[] | null };
  /** The Hollow alive, and the attacks still warning. */
  hollow: number;
  warnings: number;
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

/** A site of the map, by its discovery's id or as `state().sites` gives it. */
export type SiteRef = string | { discovery: string };

/** The longest `moveTo` without a budget of its own: a minute of steps. */
export const MOVE_LIMIT = 3600;

/** The follow camera's yaw (apps/client/src/rendering/camera/framing.ts `YAW`): north is up-right on screen. */
const YAW = (5 * Math.PI) / 4;
/** The floating stick's reach in px (apps/client/src/input/tuning.ts `stickRadius`): held just inside it. */
const STICK_HOLD = 52;
/** A key direction is held when the way's share along it passes this (eight directions, 22.5° each side). */
const KEY_SHARE = 0.38;
/** A site is in reach within this of its place (packages/game-core/src/sites `INTERACT_RADIUS`). */
const INTERACT_RADIUS = 2.5;
/** The Wayfarer's speed in m/s (wayfarers/*.json), for a leg's budget of steps. */
const RUN_SPEED = 5.5;
/** Ways found again from where the Wayfarer stands when a leg of `moveTo(site)` does not arrive. */
const SITE_TRIES = 4;
/**
 * A straight walk aims this many metres ahead along the line from where it began to its target (card M4.D4): keys
 * steer in eight ways, so a walk that only aims at its target drifts up to 22.5° off that line and slides on a wall;
 * held to it, it keeps within ≈ 0.6 m.
 */
const LOOKAHEAD = 1.5;
/** A look that finds the Wayfarer moved less than this while held lifts the input, to press it afresh. */
const STILL = 0.02;
/** A straight walk that has come no 0.5 m closer in this many steps walks a way round from where it stands. */
const STALL = 120;

type Handle = {
  play(): PlayState | null;
  log(): string | null;
  hash(): string | null;
  dev: { cheats(): string | null; seen(): Record<string, number> | null };
};

/** The longest `waitFor` without a budget of its own: ten seconds of steps. */
export const WAIT_LIMIT = 600;

/**
 * The wall-clock bound of a wait for `steps` steps (or frames): a loaded desk runs the game at a fraction of its
 * pace, so a wait counts steps, and its clock only catches a game that stopped: at a tenth of its pace (card M3.D3).
 */
export const wallFor = (steps: number, floor: number) => Math.max(floor, Math.ceil((steps / 60) * 10_000));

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
  private crowd: number | undefined;
  /** Who answers a boon offer: its first card at once (`&boons=first`), or the player on the boon screen. */
  private offers: 'first' | 'shown' = 'first';
  /** The input held now: the keys down, or the stick's origin and where the finger is. */
  private keys: string[] = [];
  /** The Resonator's offers made at the walk's last look: one more, and the input held is pressed afresh. */
  private made = 0;
  private stick: { cdp: CDPSession; from: { x: number; y: number }; at: { x: number; y: number } } | null =
    null;

  constructor(page: Page, gl: 'auto' | 'webgl2' = 'auto', touch = false) {
    this.page = page;
    this.gl = gl;
    this.touch = touch;
    if (page.context().browser()?.browserType().name() !== 'chromium') {
      const loads = new Set<Request>();
      page.on('request', (r) => loads.add(r));
      page.on('requestfinished', (r) => loads.delete(r));
      page.on('requestfailed', (r) => loads.delete(r));
      this.loads = loads;
    }
  }

  /** The page's requests under way, kept off Chrome (`open`). */
  private readonly loads: Set<Request> | null = null;

  /** Waits for no request under way for 300 ms (at most 15 s). */
  private async settled(): Promise<void> {
    const until = Date.now() + 15_000;
    let quiet = 0;
    while (quiet < 3 && Date.now() < until) {
      await this.page.waitForTimeout(100);
      quiet = this.loads?.size ? 0 : quiet + 1;
    }
  }

  /** Opens the client and waits for the shell to be on screen. */
  async open(options: OpenOptions = {}): Promise<void> {
    const query = [options.query, this.gl === 'webgl2' ? 'gl=webgl2' : ''].filter(Boolean).join('&');
    // Firefox and WebKit reject the loads a page leaves under way (a lazy screen, a model) and report it
    // after the next page is there: a page is left once its loads settle, as a player's would be.
    if (this.loads && this.page.url().startsWith('http')) await this.settled();
    await this.page.goto(query ? `/play/?${query}` : '/play/');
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
    const desk = deskLoad();
    await this.page.waitForFunction(
      (target) => (window as unknown as { __game: { perf(): PerfInfo } }).__game.perf().frames >= target,
      from + frames,
      { timeout: wallFor(frames, 30_000) },
    );
    return { ...(await read()), desk: desk() };
  }

  /**
   * A session on the sample `?play=<sample>` (game/sample.ts: `causeway`, or a map's id) on `seed`, once it has
   * stepped: its first state. A map's layout is the fixed one the specs walk unless `layout` asks for the seed's;
   * `crowd` puts a crowd of that many Hollowlings in place of the map's script (`&crowd=<n>`). A full Resonator's offer
   * takes its first card at once (`&boons=first`) unless `offers` is `shown`: the boon screen then waits for the player.
   */
  async play(
    sample = 'causeway',
    seed = 'e2e',
    layout: 'fixed' | 'seeded' = 'fixed',
    crowd?: number,
    offers: 'first' | 'shown' = 'first',
  ): Promise<PlayState> {
    this.offers = offers;
    this.sample = sample;
    this.seed = seed;
    this.layout = layout;
    this.crowd = crowd;
    await this.open({ query: this.search() });
    expect(await this.screen()).toBe('play');
    // The session starts once the screen has its canvas: wait for its first step.
    await this.page.waitForFunction(
      () => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= 1,
      undefined,
      { timeout: 30_000 },
    );
    return this.state();
  }

  /** The query `play` opened, for the Node side (the replay, the way finder). */
  private search(): string {
    const query = new URLSearchParams({ play: this.sample, seed: this.seed, layout: this.layout });
    if (this.crowd !== undefined) query.set('crowd', String(this.crowd));
    // A full Resonator takes its first card at once, unless the spec is about the boon screen (card M4.C1).
    if (this.offers === 'first') query.set('boons', 'first');
    return `${query}`;
  }

  /** The session now (throws off the play screen). */
  async state(): Promise<PlayState> {
    const now = await this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.play());
    if (!now) throw new Error('no session on screen');
    return now;
  }

  /**
   * The state once the session has run `n` more steps (a slow machine walks as far as a fast one), or at once when the
   * map has ended: no step follows its end (M5.A5: a walk round a wall the map ended in waited 20 s for one).
   */
  async steps(n: number): Promise<PlayState> {
    const from = (await this.state()).step;
    await this.page.waitForFunction(
      (target) => {
        const now = (window as unknown as { __game: Handle }).__game.play();
        return !now || now.ended || now.step >= target;
      },
      from + n,
      { timeout: wallFor(n, 20_000) },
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
      { timeout: wallFor(steps, 60_000) },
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
   * energy full or empty, the Wayfarer's fall or brought low, the colossus arrived with the Wayfarer beside it (the map completed), the Resonator full.
   * Recorded like `spawn`.
   */
  async cheat(
    kind: 'energy' | 'drain' | 'fall' | 'low' | 'arrive' | 'resonate' | 'slay',
  ): Promise<PlayState> {
    return this.devAction(`dev-${kind}`);
  }

  /** The encounter's phase `n` (from 0) started now by the dev panel: its groups are due at once. Recorded like `spawn`. */
  async phase(n: number): Promise<PlayState> {
    return this.devAction(`dev-phase-${n}`);
  }

  /**
   * The Wayfarer set down `metres` (50 or 75) from the colossus by the dev panel (the far and lost bands without the
   * walk), once it has. Recorded like `spawn`.
   */
  async away(metres: 50 | 75): Promise<PlayState> {
    return this.devAction(`dev-away-${metres}`);
  }

  /**
   * The Wayfarer set down within reach of the map's site `discovery` by the dev panel (card M4.C5: a site reached
   * without the walk; its channel still held, `interact`), once it has. Recorded like `spawn`.
   */
  async visit(discovery: string): Promise<PlayState> {
    return this.devAction(`dev-visit-${discovery}`);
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
   * Walks the Wayfarer to (x, z) on the map by the project's input, holding the straight line there (steering four
   * times a second by the stick, eight by the keys, sixteen when near), round a wall it stalls on, and lets go once
   * within `within` m. With `steps`, returns after that many still holding the input, never going round.
   * Given a site instead, walks there round the map's walls (`toSite`).
   */
  async moveTo(x: number, z: number, options?: MoveOptions): Promise<PlayState>;
  async moveTo(site: SiteRef): Promise<PlayState>;
  async moveTo(to: number | SiteRef, z?: number, options: MoveOptions = {}): Promise<PlayState> {
    if (typeof to !== 'number') return this.toSite(to);
    return this.walk(to, z ?? 0, options);
  }

  /**
   * Walks next to a piece of the ground kit (`role`: `pillar`, `wall`…, rendering/map/pieces.ts), the nearest one
   * a way reaches, by the corners of a way round the map's walls; returns where it stands and the piece.
   */
  async walkToPiece(role: 'pillar' | 'wall' | 'tree' | 'cliff'): Promise<{ at: PlayState; piece: MapPoint }> {
    const { piecesOn } = (await tsImport('./path.ts', import.meta.url)) as typeof import('./path');
    const now = await this.state();
    const piece = piecesOn(this.search(), role, now.wayfarer)[0];
    if (!piece) throw new Error(`walkToPiece(${role}): none on the map`);
    await this.followWay(piece);
    await this.release();
    return { at: await this.steps(4), piece };
  }

  /**
   * Walks to a site of the map by the corners of a way round its walls (`fixtures/path.ts`, found in Node on the map
   * the browser plays) and returns once it is in reach: the Interact button offers it, or, found already, within its
   * reach. A leg that does not arrive in twice its time (a Hollow in the way, the colossus's foot, a shove) finds the
   * way again from where the Wayfarer stands.
   */
  private async toSite(which: SiteRef): Promise<PlayState> {
    const id = typeof which === 'string' ? which : which.discovery;
    const inReach = (now: PlayState) => {
      const site = now.sites.find((s) => s.discovery === id);
      if (!site) throw new Error(`moveTo(${id}): no such site on the map`);
      const near = Math.hypot(site.x - now.wayfarer.x, site.z - now.wayfarer.z) <= INTERACT_RADIUS - 0.5;
      return near && (site.found || now.interact.offered === 'site');
    };
    for (let tries = 0; tries < SITE_TRIES; tries++) {
      const now = await this.state();
      if (inReach(now)) return now;
      await this.followWay(now.sites.find((s) => s.discovery === id) as MapPoint);
      await this.release();
      // The Interact button follows the step: a few more for it to offer the site.
      const here = await this.steps(4);
      if (inReach(here)) return here;
    }
    throw new Error(`moveTo(${id}): not in reach after ${SITE_TRIES} ways`);
  }

  /**
   * Walks the corners of a way round the map's walls from where the Wayfarer stands to `to` (`fixtures/path.ts`, found
   * in Node on the map the browser plays), each leg in twice its time; returns at the first leg that does not arrive,
   * still holding the input.
   */
  private async followWay(to: MapPoint): Promise<PlayState> {
    const { pathOn } = (await tsImport('./path.ts', import.meta.url)) as typeof import('./path');
    let now = await this.state();
    let at: MapPoint = now.wayfarer;
    const way = pathOn(this.search(), at, to);
    for (const [i, corner] of way.entries()) {
      // The last corner is the site's centre: its model (SITE_BLOCK, 1.5 m round) stops the Wayfarer 1.9 m from it.
      const within = i === way.length - 1 ? INTERACT_RADIUS - 0.55 : 1.5;
      const steps = Math.ceil((Math.hypot(corner.x - at.x, corner.z - at.z) / RUN_SPEED) * 120) + 120;
      now = await this.walk(corner.x, corner.z, { within, steps });
      if (Math.hypot(corner.x - now.wayfarer.x, corner.z - now.wayfarer.z) > within) break;
      at = corner;
    }
    return now;
  }

  /**
   * Walks straight to (x, z): `moveTo`'s. It holds the line from where it began (`LOOKAHEAD`): eight key directions
   * alone drift off it and slide on a wall. Without a budget of steps (a fixed target), a walk that stalls (`STALL`)
   * walks a way round from where it stands (`followWay`) and goes on.
   */
  private async walk(x: number, z: number, options: MoveOptions): Promise<PlayState> {
    const within = options.within ?? 1;
    const budget = options.steps ?? MOVE_LIMIT;
    let now = await this.state();
    const from = now.step;
    let line: MapPoint = { x: now.wayfarer.x, z: now.wayfarer.z };
    let best = { d: Number.POSITIVE_INFINITY, step: from };
    let detours = 0;
    for (;;) {
      const dx = x - now.wayfarer.x;
      const dz = z - now.wayfarer.z;
      const d = Math.hypot(dx, dz);
      if (d <= within || now.ended) {
        await this.release();
        return now;
      }
      if (now.step - from >= budget) {
        if (options.steps !== undefined) return now;
        await this.release();
        const { x: wx, z: wz } = now.wayfarer;
        throw new Error(
          `moveTo(${x}, ${z}): still ${d.toFixed(1)} m away after ${budget} steps, at (${wx.toFixed(2)}, ${wz.toFixed(2)})`,
        );
      }
      if (d < best.d - 0.5) best = { d, step: now.step };
      if (
        options.steps === undefined &&
        this.sample &&
        now.step - best.step >= STALL &&
        detours < SITE_TRIES
      ) {
        detours++;
        now = await this.followWay({ x, z });
        line = { x: now.wayfarer.x, z: now.wayfarer.z };
        best = { d: Number.POSITIVE_INFINITY, step: now.step };
        continue;
      }
      const aim = ahead(line, { x, z }, now.wayfarer);
      const ax = aim.x - now.wayfarer.x;
      const az = aim.z - now.wayfarer.z;
      const a = Math.hypot(ax, az) || 1;
      await this.steer(ax / a, az / a);
      const was = now;
      // The keys look twice as often as the stick: eight ways keep to the line only by turning back to it.
      now = await this.steps(d < 3 ? 4 : this.touch ? 15 : 8);
      // The game let go of the input: a boon offer does (`Hud`'s `onChoosing`), even one `&boons=first` takes at
      // once, and a steer that has not turned sends nothing, so the Wayfarer stood on neutral frames for good (M5.A5).
      // Lifted after an offer (since the last look, this walk's or one before), or when held it stood still, the next
      // look presses afresh, as a player does.
      const still = Math.hypot(now.wayfarer.x - was.wayfarer.x, now.wayfarer.z - was.wayfarer.z) < STILL;
      if (still || now.resonator.made !== this.made) await this.release();
      this.made = now.resonator.made;
    }
  }

  /**
   * Holds Interact as the project does (a thumb on its button on touch, F on the desktop) until the simulation emits
   * `until` (`site_found` for a site's channel, `pickup` for a relic lying in reach), within `steps`; then lets go.
   */
  async interact(until = 'site_found', steps = 1200): Promise<PlayState> {
    await this.release();
    const base = await this.seen(until);
    return this.holding('hud-interact', 'KeyF', () => this.after(until, base, steps));
  }

  /**
   * Holds the recall as the project does (a thumb on its button on touch, R on the desktop) until the Wayfarer is
   * pulled back into the Wake (`recalled`), within `steps`; then lets go. Outside the Wake, its rest over.
   */
  async recall(steps = 240): Promise<PlayState> {
    await this.release();
    const base = await this.seen('recalled');
    return this.holding('hud-recall', 'KeyR', () => this.after('recalled', base, steps));
  }

  /**
   * God mode by the dev panel's switch (its first): the Wayfarer's health and mercy held, so no blow lands, and the
   * colossus's vitality. Recorded like `spawn`.
   */
  async god(on = true): Promise<PlayState> {
    const cheats = () =>
      this.page.evaluate(() => (window as unknown as { __game: Handle }).__game.dev.cheats() ?? '');
    const open = this.page.getByTestId('dev-open');
    await open.click();
    const toggle = this.page.getByTestId('dev-panel').getByRole('switch').first();
    if ((await toggle.getAttribute('aria-checked')) !== String(on)) {
      const before = await cheats();
      await toggle.click();
      await this.page.waitForFunction(
        (was) => ((window as unknown as { __game: Handle }).__game.dev.cheats() ?? '') !== was,
        before,
        { timeout: 20_000 },
      );
    }
    await open.click();
    return this.state();
  }

  /** Holds a HUD button (a finger on it on touch) or a key (the desktop) while `until` runs, then lets go. */
  private async holding<T>(testId: string, key: string, until: () => Promise<T>): Promise<T> {
    if (!this.touch) {
      await this.page.keyboard.down(key);
      try {
        return await until();
      } finally {
        await this.page.keyboard.up(key);
      }
    }
    const button = this.page.getByTestId(testId);
    await expect(button).toBeVisible();
    const b = await button.boundingBox();
    if (!b) throw new Error(`${testId} not drawn`);
    const cdp = await this.page.context().newCDPSession(this.page);
    const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    try {
      return await until();
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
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
    return replay(this.search(), text, cheats);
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

/**
 * Where a straight walk from `from` to `to` aims with the Wayfarer `at`: `LOOKAHEAD` m along the line past the point
 * of it nearest the Wayfarer, or the target itself once that is beyond it.
 */
function ahead(from: MapPoint, to: MapPoint, at: MapPoint): MapPoint {
  const lx = to.x - from.x;
  const lz = to.z - from.z;
  const len = Math.hypot(lx, lz);
  if (len < 1e-6) return to;
  const along = ((at.x - from.x) * lx + (at.z - from.z) * lz) / len + LOOKAHEAD;
  if (along >= len) return to;
  return { x: from.x + (lx * along) / len, z: from.z + (lz * along) / len };
}
