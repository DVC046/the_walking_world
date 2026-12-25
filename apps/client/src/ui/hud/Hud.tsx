// The HUD (card M1.C3, docs/game/13-ui-ux.md#the-hud, docs/systems/client.md#the-hud): kept to the edges over the play
// screen. The top: the Wayfarer's health at the left; the colossus's vitality, core energy and three zone icons at the
// right; pause in the corner; the route's progress as a thin line under them. The encounter's line briefly at the centre.
// The compass at the edge toward the colossus when it is off screen or the Wayfarer has left its Wake, and an ember
// chevron for a warning off screen near the Wayfarer, a violet one toward a spit winding up off screen (M3.C3); the siege's
// bar under the progress while the colossus breaks the rocks (SiegeBar.tsx); the boss's there through its fight (BossBar.tsx). The meters read the projection (game/projection.ts), taken ten
// times a second and at once after an event they show; the compass and the chevrons follow the camera every animation
// frame by reference, outside React. Wide and docked layouts set the meters into side columns (hud.css). The band is the
// simulation's (card M2.C1): the compass's colour and pulse by it, the recall button above the skill buttons outside the
// Wake, and the music's cue when it changes (game/wake/music.ts). A site in reach (card M2.C3) brings the Interact button
// beside the recall, its ring filling over the channel; a find, the discovery's card (Interact.tsx). The Resonator's bar
// under the health glows full while a boon offer stands, and the boon choice is over the field (card M4.C1,
// ui/screens/BoonChoice.tsx): the session waits on it.
import { memo, type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import type * as THREE from 'three/webgpu';
import { spitters } from '../../game/hollow/screamer';
import type { Projection } from '../../game/projection';
import type { Session } from '../../game/session';
import { interactPaint, makeInteractPaint } from '../../game/sites/look';
import { makeRecallPaint, recallPaint } from '../../game/wake/look';
import { BandWatch, resetMusic } from '../../game/wake/music';
import { useT } from '../../i18n/i18n';
import { cx } from '../kit/format';
import { Icon, type IconName } from '../kit/icons';
import { IconButton } from '../kit/kit';
import { BoonChoice } from '../screens/BoonChoice';
import { BossBar } from './BossBar';
import {
  DiscoveryCard,
  discoveryShown,
  INTERACT_SIZE,
  InteractButton,
  type InteractHold,
  paintInteract,
} from './Interact';
import {
  type EdgePlace,
  edgePlace,
  HUD_EVERY_MS,
  lineShown,
  onScreen,
  type Rect,
  toPixels,
  zoneShown,
} from './look';
import { PausePanel } from './PausePanel';
import { paintRecall, RECALL_SIZE, RecallButton, type RecallHold } from './RecallButton';
import { SiegeBar } from './SiegeBar';
import { type ScreenPoint, screenOf } from './screen';
import { ZoneIcon } from './ZoneIcon';
import './hud.css';

/** Ember chevrons drawn at most at once. */
const CHEVRONS = 4;
/** The bodies winding up a spit, found each frame (screamer.ts). */
const spitting: number[] = new Array(CHEVRONS).fill(-1);
/** A warning this near the Wayfarer (m) is aimed at it. */
const NEAR_WAYFARER = 18;
/** Frames the band pieces are warmed for as the screen opens, half filled then empty: a loaded machine rasters late. */
const WARM_FRAMES = 60;
/** Half a marker's size at the edge (px), and the room kept from the HUD's top and the controls. */
const COMPASS_HALF = 26;
const CHEVRON_HALF = 16;
const EDGE_GAP = 8;
/**
 * The colossus counts as on screen while its middle is no further than this outside the edges (in device units): a giant
 * that big still shows its flank while its middle is just off.
 */
const ON_SCREEN_MARGIN = -0.2;

export interface HudProps {
  session: Session;
  /** The game camera, once the canvas has drawn. */
  camera: () => THREE.Camera | null;
  /** Whether Esc or P may pause now (while the Mark is aimed, Esc cancels it instead). */
  canPause: () => boolean;
  onPause(paused: boolean): void;
  onLeave(): void;
  /** The recall's hold by its button (the input's `recall`); R reaches it through the input itself. */
  recall?: RecallHold;
  /** More in the pause menu (development: Save a replay, card M2.D1). */
  pauseExtra?: ReactNode;
  /** The Interact button's hold (the input's `interact`); F reaches it through the input itself. */
  interact?: InteractHold;
  /** A boon offer opened, or a card is about to be taken: what the input holds lets go (card M4.C1). */
  onChoosing?(): void;
}

interface HudBarProps {
  icon: IconName;
  label: string;
  value: number;
  max: number;
  tone: 'health' | 'vitality' | 'energy' | 'resonator';
  low?: boolean;
  /** Full and glowing (the Resonator with a boon ready). */
  full?: boolean;
  small?: boolean;
  testid: string;
}

/** Its props are plain values: drawn again only when one changes (the HUD takes the projection ten times a second, M5.D6). */
const HudBar = memo(function HudBar({
  icon,
  label,
  value,
  max,
  tone,
  low,
  full,
  small,
  testid,
}: HudBarProps) {
  const shown = Math.max(0, Math.ceil(value));
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track and fill
    <div
      className={cx(
        'ww-hud-bar',
        `ww-hud-bar--${tone}`,
        low && 'ww-hud-bar--low',
        small && 'ww-hud-bar--small',
      )}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={shown}
      data-full={full ? '' : undefined}
      data-testid={testid}
    >
      <Icon name={icon} size={small ? 14 : 18} />
      <span className="ww-hud-track">
        <span className="ww-hud-fill" style={{ transform: `scaleX(${share})` }} />
      </span>
      {small ? null : <span className="ww-hud-value">{shown}</span>}
    </div>
  );
});

/** The recall button's own hold when the screen gives none (the gallery): nothing. */
const NO_HOLD: RecallHold = { press: () => {}, release: () => {} };

export function Hud({
  session,
  camera,
  canPause,
  onPause,
  onLeave,
  recall = NO_HOLD,
  interact = NO_HOLD,
  pauseExtra,
  onChoosing,
}: HudProps) {
  const t = useT();
  const [p, setP] = useState<Projection>(() => session.projection());
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const compass = useRef<HTMLDivElement>(null);
  const recallButton = useRef<HTMLButtonElement>(null);
  const interactButton = useRef<HTMLButtonElement>(null);
  const chevrons = useRef<(HTMLDivElement | null)[]>([]);
  const tRef = useRef(t);
  tRef.current = t;

  const pause = (next: boolean) => {
    setPaused(next);
    if (!next) setSettings(false);
    session.setPaused(next);
    onPause(next);
  };
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Esc and P pause and resume (caught before the input, so Esc still cancels an aimed Mark first).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.code !== 'Escape' && e.code !== 'KeyP') || e.repeat) return;
      if (!pausedRef.current && !canPause()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      // Esc in the settings goes back to the pause.
      if (pausedRef.current && settingsRef.current && e.code === 'Escape') setSettings(false);
      else if (!settingsRef.current) pauseRef.current(!pausedRef.current);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [canPause]);

  // A boon offer opening lets go of what the input holds: nothing walks on under the cards.
  const choosing = p.resonator.offer !== null;
  const choosingRef = useRef(onChoosing);
  choosingRef.current = onChoosing;
  useEffect(() => {
    if (choosing) choosingRef.current?.();
  }, [choosing]);

  // Leaving the screen never leaves the session held.
  useEffect(() => () => session.setPaused(false), [session]);

  // The first frames warm the pieces a band shows (`Warm`): drawn once, all but unseen, so the browser's raster builds
  // their GPU pipelines as the screen opens, never on the first leaving of the Wake (card M3.C6).
  const warm = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = warm.current;
    if (!el) return;
    let left = WARM_FRAMES;
    let raf = 0;
    const tick = () => {
      if (--left === WARM_FRAMES / 2) el.dataset.phase = 'empty';
      if (left > 0) raf = requestAnimationFrame(tick);
      else el.hidden = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // The projection ten times a second and at once after an event; the markers at the edge every frame.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const rect: Rect = { left: 0, top: 0, right: 0, bottom: 0 };
    let width = 0;
    let height = 0;
    const measure = () => {
      width = el.clientWidth;
      height = el.clientHeight;
      const bar = top.current;
      rect.left = EDGE_GAP;
      rect.right = width - EDGE_GAP;
      rect.top = (bar ? bar.offsetTop + bar.offsetHeight : 0) + EDGE_GAP;
      // The boon choice keeps below the top where there is the height (boon.css).
      el.style.setProperty('--ww-hud-top', `${Math.round(rect.top)}px`);
      const controls = el.parentElement?.querySelector('.ww-controls');
      const own = el.getBoundingClientRect();
      const box = controls?.getBoundingClientRect();
      const below = box ? box.top - own.top : height;
      // The recall button stands above the skill buttons, at their outer edge; the markers keep above it.
      const button = recallButton.current;
      if (button) {
        const right = box ? controls?.getAttribute('data-side') !== 'left' : true;
        const x = box
          ? right
            ? box.right - own.left - RECALL_SIZE
            : box.left - own.left
          : width - EDGE_GAP - RECALL_SIZE;
        const y = Math.min(height, below) - 2 * EDGE_GAP - RECALL_SIZE;
        // By its corner, not a transform: a pressed skill button scales (kit.css).
        button.style.left = `${x}px`;
        button.style.top = `${y}px`;
        // The Interact button beside it, toward the middle.
        const other = interactButton.current;
        if (other) {
          other.style.left = `${right ? x - INTERACT_SIZE - 2 * EDGE_GAP : x + RECALL_SIZE + 2 * EDGE_GAP}px`;
          other.style.top = `${y}px`;
        }
      }
      rect.bottom = Math.max(
        rect.top + 2 * COMPASS_HALF,
        Math.min(height, below) - 3 * EDGE_GAP - RECALL_SIZE,
      );
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);

    const world = session.world;
    const middle = world.colossusDef.height / 2;
    const at: ScreenPoint = { x: 0, y: 0, ahead: true };
    const place: EdgePlace = { x: 0, y: 0, angle: 0, inside: false };
    let shownMetres = -1;
    let shownBand = '';
    let half = COMPASS_HALF;
    let halfStale = false;
    let compassOn = false;
    let taken = 0;
    let noted = session.memory.noted;
    let raf = 0;
    const paint = makeRecallPaint();
    const offer = makeInteractPaint();
    const bands = new BandWatch();
    resetMusic();

    const drawCompass = (cam: THREE.Camera | null) => {
      const c = compass.current;
      if (!c) return;
      const w = world.wayfarer;
      const col = world.colossus;
      const metres = Math.hypot(col.x - w.x, col.z - w.z);
      const band = world.wake.band;
      let show = false;
      if (cam) {
        // On screen while its feet or its middle show; the compass then points at its middle.
        screenOf(cam, col.x, 0, col.z, at);
        const feet = onScreen(at.x, at.y, at.ahead, ON_SCREEN_MARGIN);
        screenOf(cam, col.x, middle, col.z, at);
        show = band !== 'wake' || !(feet || onScreen(at.x, at.y, at.ahead, ON_SCREEN_MARGIN));
        if (show) {
          const px = toPixels(at.x, at.y, width, height);
          edgePlace(px.x, px.y, rect, half, place);
          c.style.transform = `translate(${place.x - half}px, ${place.y - COMPASS_HALF}px)`;
          c.style.setProperty('--ww-hud-angle', `${place.angle}rad`);
        }
      }
      if (show !== compassOn) {
        compassOn = show;
        c.hidden = !show;
      }
      if (!show) return;
      const m = Math.round(metres);
      if (m !== shownMetres) {
        shownMetres = m;
        const label = c.querySelector('.ww-hud-compass-m');
        if (label) label.textContent = tRef.current('ui.hud.metres', { metres: m });
        c.setAttribute('aria-label', tRef.current('ui.hud.compass', { metres: m }));
        // A longer label widens it (the pseudo-locale): the edge keeps the whole of it on screen. Read at the next
        // frame's start, before anything is written: read now, it would lay the page out again (card M5.D6).
        halfStale = true;
      }
      if (band !== shownBand) {
        shownBand = band;
        c.dataset.band = band;
      }
    };

    const mark = (el: HTMLDivElement | null | undefined, kind: 'warning' | 'spit') => {
      if (!el) return;
      el.hidden = false;
      if (el.dataset.kind !== kind) el.dataset.kind = kind;
      el.style.transform = `translate(${place.x - CHEVRON_HALF}px, ${place.y - CHEVRON_HALF}px) rotate(${place.angle}rad)`;
    };

    const drawChevrons = (cam: THREE.Camera | null) => {
      let n = 0;
      if (cam) {
        const w = world.wayfarer;
        for (const a of world.attacks) {
          if (n >= CHEVRONS) break;
          if (a.struck || a.damage <= 0 || world.step >= a.strikeAt) continue;
          if (Math.hypot(a.shape.x - w.x, a.shape.z - w.z) > NEAR_WAYFARER) continue;
          screenOf(cam, a.shape.x, 0, a.shape.z, at);
          if (onScreen(at.x, at.y, at.ahead)) continue;
          const px = toPixels(at.x, at.y, width, height);
          edgePlace(px.x, px.y, rect, CHEVRON_HALF, place);
          mark(chevrons.current[n++], 'warning');
        }
        // A spit winding up off the screen (card M3.C3): the mark toward the one about to spit, lit in its violet.
        const t = world.hollow.table;
        const k = spitters(world.projectiles, t, world.step, spitting);
        for (let j = 0; j < k && n < CHEVRONS; j++) {
          const o = spitting[j] ?? -1;
          screenOf(cam, t.x[o] ?? 0, 0, t.z[o] ?? 0, at);
          if (onScreen(at.x, at.y, at.ahead)) continue;
          const px = toPixels(at.x, at.y, width, height);
          edgePlace(px.x, px.y, rect, CHEVRON_HALF, place);
          mark(chevrons.current[n++], 'spit');
        }
      }
      for (let i = n; i < CHEVRONS; i++) {
        const el = chevrons.current[i];
        if (el && !el.hidden) el.hidden = true;
      }
    };

    const frame = (now: number) => {
      if (halfStale && compass.current) {
        halfStale = false;
        half = Math.max(COMPASS_HALF, compass.current.offsetWidth / 2);
      }
      if (now - taken >= HUD_EVERY_MS || session.memory.noted !== noted) {
        taken = now;
        noted = session.memory.noted;
        setP(session.projection());
      }
      const cam = camera();
      if (bands.update(world.wake.band, world.step)) el.dataset.band = world.wake.band;
      const button = recallButton.current;
      if (button) paintRecall(button, recallPaint(world, paint));
      const other = interactButton.current;
      if (other) paintInteract(other, interactPaint(world, offer));
      drawCompass(cam);
      drawChevrons(cam);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
    };
  }, [session, camera]);

  const w = p.wayfarer;
  const c = p.colossus;
  const r = p.resonator;
  const line = lineShown(p);
  const found = discoveryShown(p);
  return (
    <div ref={root} className="ww-hud" data-testid="hud">
      <div ref={top} className="ww-hud-top">
        <div className="ww-hud-side ww-hud-side--wayfarer" data-testid="hud-wayfarer">
          <HudBar
            icon="health"
            label={t('ui.hud.health')}
            value={w.health}
            max={w.maxHealth}
            tone="health"
            low={w.health < w.maxHealth * 0.3}
            testid="hud-health"
          />
          <HudBar
            icon="fragment"
            label={t(r.offer ? 'ui.hud.resonator_full' : 'ui.hud.resonator')}
            value={r.offer ? r.size : r.into}
            max={r.size}
            tone="resonator"
            full={r.offer !== null}
            small
            testid="hud-resonator"
          />
        </div>
        <div className="ww-hud-side ww-hud-side--colossus" data-testid="hud-colossus">
          <HudBar
            icon="colossus"
            label={t('ui.hud.vitality')}
            value={c.vitality}
            max={c.maxVitality}
            tone="vitality"
            low={c.vitality < c.maxVitality * 0.3}
            testid="hud-vitality"
          />
          <div className="ww-hud-energy-row">
            <HudBar
              icon="pulse"
              label={t('ui.hud.energy')}
              value={c.energy}
              max={c.maxEnergy}
              tone="energy"
              small
              testid="hud-energy"
            />
            <div className="ww-hud-zones" data-testid="hud-zones">
              {p.zones.map((z) => {
                const look = zoneShown(z, p.step);
                const name = t(`zone.${z.zone}`);
                return (
                  <span
                    key={z.zone}
                    className="ww-hud-zone"
                    data-state={look.state}
                    data-hit={look.hit ? '' : undefined}
                    role="img"
                    aria-label={t(`ui.hud.zone_${look.state}`, { zone: name })}
                    data-testid={`hud-zone-${z.zone}`}
                  >
                    <ZoneIcon zone={z.zone} broken={look.state === 'broken'} />
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        <IconButton
          icon="pause"
          label={t('ui.hud.pause')}
          className="ww-hud-pause"
          data-testid="pause"
          onClick={() => pause(true)}
        />
        {/* biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track and fill */}
        <div
          className="ww-hud-progress"
          role="meter"
          aria-label={t('ui.hud.progress')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p.progress * 100)}
          data-testid="hud-progress"
        >
          <span className="ww-hud-progress-fill" style={{ transform: `scaleX(${p.progress})` }} />
        </div>
      </div>
      <SiegeBar siege={p.siege} />
      <BossBar boss={p.boss} />
      {line ? (
        <p key={line.at} className="ww-hud-line" role="status" data-testid="hud-line">
          {t(line.key)}
        </p>
      ) : null}
      <div ref={compass} className="ww-hud-compass" role="img" hidden data-testid="hud-compass">
        <span className="ww-hud-compass-arrow" />
        <Icon name="colossus" size={18} />
        <span className="ww-hud-compass-m" />
      </div>
      <Warm ref={warm} />
      {found ? <DiscoveryCard found={found} /> : null}
      <RecallButton hold={recall} ref={recallButton} />
      <InteractButton hold={interact} ref={interactButton} />
      {Array.from({ length: CHEVRONS }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pool, written by place every frame
          key={i}
          ref={(el) => {
            chevrons.current[i] = el;
          }}
          className="ww-hud-chevron"
          aria-hidden="true"
          hidden
          data-testid="hud-chevron"
        />
      ))}
      <BoonChoice
        offer={r.offer}
        made={r.made}
        boons={session.world.content.boons}
        active={!paused}
        onChoose={(index) => {
          onChoosing?.();
          session.choose(index);
        }}
      />
      {paused ? (
        <PausePanel
          settings={settings}
          onSettings={setSettings}
          onResume={() => pause(false)}
          onLeave={onLeave}
          extra={pauseExtra}
        />
      ) : null}
    </div>
  );
}

/**
 * Copies of the pieces a band shows, each paint they take once (the rings half filled, then empty), drawn a speck
 * at full opacity (a faded layer is drawn by other pipelines) for the screen's first frames, then hidden.
 */
function Warm({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="ww-hud-warm" data-phase="filled" aria-hidden="true">
      <span className="ww-skill ww-hud-recall">
        <span className="ww-hud-recall-hold" />
        <Icon name="wake" size={26} />
        <span className="ww-hud-recall-key">R</span>
      </span>
      <span className="ww-skill ww-hud-interact">
        <span className="ww-hud-interact-hold" />
        <Icon name="discovery" size={26} />
      </span>
      <span className="ww-hud-compass" data-band="exploring">
        <span className="ww-hud-compass-arrow" />
        <Icon name="colossus" size={18} />
        <span className="ww-hud-compass-m">15</span>
      </span>
      {/* The beats drawn by the compositor (hud.css, M5.D6): their layers made before they are first needed. */}
      <span className="ww-hud-compass" data-band="lost" />
      <span className="ww-skill ww-hud-recall" data-lost="" />
      <span className="ww-hud-zone" data-hit="" />
      <span className="ww-hud-bar ww-hud-bar--resonator ww-hud-bar--small" data-full="">
        <span className="ww-hud-track">
          <span className="ww-hud-fill" />
        </span>
      </span>
      <span className="ww-boon-layer">
        <span className="ww-card ww-card--colossus ww-card--rare">
          <span className="ww-card-name">·</span>
        </span>
      </span>
      <span className="ww-hud-boss" data-roaring="" data-open="">
        <span className="ww-hud-boss-name">·</span>
        <span className="ww-hud-boss-track">
          <span className="ww-hud-boss-fill" />
          <span className="ww-hud-boss-mark" />
        </span>
        <span className="ww-hud-boss-weak">
          <span className="ww-hud-boss-pip" />
        </span>
      </span>
    </div>
  );
}
