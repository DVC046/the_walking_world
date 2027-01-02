// The play screen (`play`; development: `/?play=<sample>`, docs/systems/client.md#the-session): a session on a
// map, the game canvas following the Wayfarer, the ground, the actors, the Hollow and the combat's effects, the input wired to the session through
// the camera (one InputFrame per step), the camera's frame by the band, the Mark's slam held in view and the outlines
// behind the giant (card M2.C2, rendering/camera/), the touch controls over it with the skills' rings, the Mark's aim and the
// giant's answer (card M1.C2), the Wake's ring, the route ahead and the recall's tether (card M2.C1, wake/), and the HUD
// over it all with its pause and the recall button (cards M1.C3, M2.C1, ui/hud/); the sites with their columns of light,
// the pickups and the relic in hand, the Interact button and the discovery's card (card M2.C3, sites/); the boss, its bar,
// the camera's `boss` frame on it and the colossus, and the map's gate (card M3.C2, boss/); the boon choice, the session
// waiting on it (card M4.C1). The map's end and the pause's
// Leave hand the journey's result to the flow (card M1.C4, result.ts); a journey's map (card M3.C1, journey.ts) moves the
// journey on, to the rest between maps or its result, the map's ending fading to the rest. Leaving stops the session and frees what it
// made: the input's listeners, the batches, the mixers; `sessionCount()` (live.ts) counts what is left (the e2e checks it).
// In development `?replay=<url>` plays a saved replay at speed and the pause menu saves one (card M2.D1, dev/replay/).
import type { InputFrame, World } from '@ww/game-core';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { journeySeed, useFlow } from '../app/flow';
import { GameSound } from '../audio/GameSound';
import { Cheats } from '../dev/cheats';
import { attachCheats } from '../dev/live';
import { useT } from '../i18n/i18n';
import { TouchControls } from '../input/controls';
import { attachInput } from '../input/dom';
import { InputState } from '../input/state';
import { cameraView } from '../input/view';
import { attachMeter, createMeter, metered, reportMap } from '../platform/meter';
import { metricsAddress } from '../platform/metrics';
import { SlamCue, threatened } from '../rendering/camera/cues';
import { frameFor, YAW } from '../rendering/camera/framing';
import type { Focus } from '../rendering/camera/rig';
import { cameraHooks, cameraStats } from '../rendering/camera/stats';
import { CombatEffects } from '../rendering/effects/CombatEffects';
import { type EdgeHold, HurtEdge } from '../rendering/effects/HurtEdge';
import { Ground } from '../rendering/map/Ground';
import { Landmarks } from '../rendering/map/Landmarks';
import { SKIES, type Sky } from '../rendering/materials/sky';
import { useSettings } from '../settings/settings';
import { Hud } from '../ui/hud/Hud';
import { Button } from '../ui/kit/kit';
import { loaded, loadReady, loadTitle } from '../ui/loading/load-store';
import { LiftLight, SessionClock, WayfarerActor } from './actors';
import { BossActor } from './boss/BossActor';
import { BossGate } from './boss/BossGate';
import { bossFocus } from './boss/look';
import { CameraBridge, type CameraHold, rayAt } from './bridge';
import { Contacts } from './Contacts';
import { ColossusActor } from './colossus/ColossusActor';
import { SiegeRocks } from './colossus/SiegeRocks';
import { siegeFocus } from './colossus/sight';
import GameCanvas from './GameCanvas';
import { HollowCrowd } from './hollow/HollowCrowd';
import { afterMap, beginJourney, journeySample } from './journey';
import { LoadWatch } from './LoadWatch';
import { Lessons } from './lessons/Lessons';
import { enterSession, leaveSession } from './live';
import { END_BEAT_MS, resultOf } from './result';
import { playSample, type Sample } from './sample';
import { Session } from './session';
import { Pickups } from './sites/Pickups';
import { SiteActors } from './sites/SiteActors';
import { makeSkillsPaint, markCost, paintSkills } from './skills/look';
import { SkillEffects } from './skills/SkillEffects';
import { WakeEffects } from './wake/WakeEffects';
import './play.css';

/** The dev panel and the shapes it draws (card M1.D2): development builds only, so a production build holds none. */
const DevPanel = import.meta.env.DEV ? lazy(() => import('../dev/DevPanel')) : null;
const DevShapes = import.meta.env.DEV ? lazy(() => import('../dev/DevShapes')) : null;
/** Replays (card M2.D1): played by `?replay=<url>`, saved from the pause menu; development builds only too. */
const ReplayLoad = import.meta.env.DEV ? lazy(() => import('../dev/replay/ReplayLoad')) : null;
const SaveReplay = import.meta.env.DEV ? lazy(() => import('../dev/replay/SaveReplay')) : null;

/** A replay to play in place of the input (dev/replay/ReplayLoad.tsx): its map, its frames, its speed, its last step. */
export interface Replayed {
  readonly sample: Sample;
  readonly source: (world: World) => InputFrame;
  readonly speed: number;
  readonly until: number;
}

/**
 * The sky the map's data names (card M3.C4); in development `&sky=<sky>` shows another (the Black Gate's, until its
 * modules are made and it can be played).
 */
function skyOf(search: string, own: Sky | undefined): Sky | undefined {
  const asked = import.meta.env.DEV ? new URLSearchParams(search).get('sky') : null;
  return asked && Object.hasOwn(SKIES, asked) ? (asked as Sky) : own;
}

export default function Play() {
  const url = ReplayLoad ? new URLSearchParams(location.search).get('replay') : null;
  if (ReplayLoad && url)
    return (
      <Suspense fallback={null}>
        <ReplayLoad url={url} render={(r) => <PlayScreen replayed={r} />} />
      </Suspense>
    );
  return <PlayScreen />;
}

function PlayScreen({ replayed }: { replayed?: Replayed }) {
  const t = useT();
  const go = useFlow((s) => s.go);
  const finish = useFlow((s) => s.finish);
  const toRest = useFlow((s) => s.toRest);
  const holdJourney = useFlow((s) => s.hold);
  const surface = useRef<HTMLDivElement>(null);
  const hold = useRef<CameraHold>({ camera: null, element: null });
  const edge = useRef<EdgeHold>({ el: null });
  // A journey's next map (the hub's, Again, Continue: the flow's journey, or a new one of the chosen), else the
  // development link's sample.
  const journey = useMemo(() => {
    const flow = useFlow.getState();
    if (replayed || !flow.journeyed) return null;
    return flow.journey ?? beginJourney(location.search, flow.journeys, undefined, flow.chosen);
  }, [replayed]);
  const sample = useMemo(() => {
    if (replayed) return replayed.sample;
    if (!journey) return playSample(location.search, journeySeed(useFlow.getState().journeys));
    return 'problems' in journey ? journey : journeySample(journey);
  }, [replayed, journey]);
  const journeyState = journey && !('problems' in journey) ? journey : null;
  useEffect(() => {
    if (journeyState) holdJourney(journeyState);
  }, [journeyState, holdJourney]);
  /** The map is over (its end, or the pause's Leave): the journey moves on, or the sample's result. */
  const ended = useMemo(
    () => (world: World) => {
      const title = 'problems' in sample ? null : sample.title;
      if (!journeyState) return finish(resultOf(world, title));
      const after = afterMap(journeyState, world);
      if ('rest' in after) toRest(after.journey, after.rest);
      else finish(after.result, after.ending);
    },
    [sample, journeyState, finish, toRest],
  );
  /** The map's ending fades to the rest between maps (play.css). */
  const [fading, setFading] = useState(false);
  const look = 'problems' in sample ? null : sample.look;
  const sky = useMemo(() => skyOf(location.search, look?.sky), [look]);
  const input = useMemo(
    () => new InputState(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'),
    [],
  );
  const session = useMemo(() => {
    if ('problems' in sample) return null;
    let made: Session | null = null;
    const view = cameraView(
      {
        yaw: YAW,
        ray: (clientX, clientY) => rayAt(hold.current, clientX, clientY),
      },
      () => made?.view().wayfarer ?? { x: 0, z: 0 },
      (x, z, within) => (made ? nearestHollow(made.world, x, z, within) : null),
    );
    // A replay plays its own frames and cheats at its speed, to its last step.
    if (replayed) return new Session(sample.options, replayed.source, replayed);
    const frame = () => input.frame(view);
    // In development the dev panel's cheats sit between the input and the session (dev/cheats.ts).
    const cheats = import.meta.env.DEV ? new Cheats() : null;
    // The player answers a boon offer on the boon screen; in development `&boons=first` takes its first card at once.
    const first = import.meta.env.DEV && new URLSearchParams(location.search).get('boons') === 'first';
    const source = cheats ? cheats.wrap(frame) : frame;
    // The playtest numbers (card M5.D3): measured only when the build names an address (platform/metrics.ts).
    const meter = metricsAddress() ? createMeter() : null;
    made = new Session(sample.options, meter ? metered(meter, source) : source, {
      choice: first ? 'first' : 'wait',
    });
    if (cheats) attachCheats(made, cheats);
    if (meter) attachMeter(made, meter);
    return made;
  }, [sample, input, replayed]);

  // The loading screen's steps (docs/systems/site.md#the-loading-screen): this chunk is in, the map is laid out and
  // named; LoadWatch, in the canvas, tells the models and the first frames. Without a map it steps aside at once.
  useEffect(() => {
    loaded('game');
    loadTitle('problems' in sample ? null : sample.title);
    if (session) loaded('map');
    else loadReady();
  }, [sample, session]);

  // The settings' controls (M5.C2): the stick's side, the Mark by tap or drag, auto-aim's strength.
  const side = useSettings((s) => s.stick);
  const markBy = useSettings((s) => s.mark);
  const aimBy = useSettings((s) => s.aim);
  useEffect(() => input.configure({ mark: markBy, aim: aimBy }), [input, markBy, aimBy]);

  useEffect(() => {
    const el = surface.current;
    if (!el || !session) return;
    enterSession(session);
    const visibility = () => session.setHidden(document.visibilityState === 'hidden');
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      leaveSession(session);
    };
  }, [session]);

  // The devices, attached again when the stick changes side (the pause's settings).
  useEffect(() => {
    const el = surface.current;
    if (!el || !session) return;
    return attachInput(el, input, { side });
  }, [session, input, side]);

  // The map's end (game-core's objective): a beat to see the arrival or the fall, then the result screen, or the
  // rest when a journey's map is completed with more to come (the beat fades to it).
  useEffect(() => {
    if (!session || 'problems' in sample) return;
    let beat = 0;
    const watch = window.setInterval(() => {
      if (!session.world.ended || beat) return;
      window.clearInterval(watch);
      const s = journeyState;
      reportMap(session, { leg: s?.next ?? 0, legs: s?.maps.length ?? 1 });
      if (s && session.world.objective.summary?.outcome === 'completed' && s.next + 1 < s.maps.length)
        setFading(true);
      beat = window.setTimeout(() => ended(session.world), END_BEAT_MS);
    }, 100);
    return () => {
      window.clearInterval(watch);
      window.clearTimeout(beat);
    };
  }, [session, sample, ended, journeyState]);

  const skills = useMemo(() => {
    if (!session) return undefined;
    const paint = makeSkillsPaint();
    return () => paintSkills(session.world, paint);
  }, [session]);
  /** The frame the Mark is aimed by while it is aimed (a drag, E at the cursor, an armed click); else none. */
  const aim = useMemo(() => () => (input.look().mark === 'idle' ? null : input.last), [input]);

  const hud = useMemo(
    () => ({
      camera: () => hold.current.camera,
      canPause: () => input.look().mark === 'idle',
      onPause: (paused: boolean) => {
        if (paused) input.releaseAll();
      },
      onLeave: () => {
        if (!session) return go('title');
        reportMap(session, { leg: journeyState?.next ?? 0, legs: journeyState?.maps.length ?? 1 });
        ended(session.world);
      },
      onChoosing: () => input.releaseAll(),
      recall: {
        press: (device: 'touch' | 'mouse') => input.pressControl('recall', device),
        release: () => input.releaseControl('recall'),
      },
      pauseExtra:
        // A replay names its map and seed: a journey's later maps start with what the maps before carried.
        SaveReplay && session && !('problems' in sample) && !replayed && (journeyState?.next ?? 0) === 0 ? (
          <Suspense fallback={null}>
            <SaveReplay session={session} sample={sample} />
          </Suspense>
        ) : undefined,
      interact: {
        press: (device: 'touch' | 'mouse') => input.pressControl('interact', device),
        release: () => input.releaseControl('interact'),
      },
    }),
    [input, go, ended, session, sample, replayed, journeyState],
  );

  /** What the camera follows each frame: the frame by the band, the threat, the Mark's slam beside the Wayfarer. */
  const follow = useMemo(() => {
    const focus: Focus & { colossus: { x: number; z: number; heading: number } } = {
      wayfarer: { x: 0, z: 0 },
      colossus: { x: 0, z: 0, heading: 0 },
      frame: 'wake',
      threatened: false,
    };
    const slams = new SlamCue();
    const fight: { x: number; z: number }[] = [];
    const rocks: { x: number; z: number }[] = [];
    cameraStats.slam = null;
    cameraStats.slamScreen = null;
    return () => {
      if (!session) return focus;
      const v = session.view();
      const world = session.world;
      focus.wayfarer.x = v.wayfarer.x;
      focus.wayfarer.z = v.wayfarer.z;
      focus.colossus.x = v.colossus.x;
      focus.colossus.z = v.colossus.z;
      focus.colossus.heading = v.colossus.heading;
      // A boss on the field (card M3.C2): the `boss` frame, holding it and the colossus beside the Wayfarer.
      const boss = bossFocus(world, v.wayfarer, v.colossus, fight);
      focus.frame = frameFor(world.wake.band, cameraHooks.boss || boss);
      focus.threatened = threatened(world, v.wayfarer.x, v.wayfarer.z);
      const slam = slams.update(session.events, world, session.now, v.colossus);
      // At a siege (card M5.C4): the rocks the colossus strikes held beside the Wayfarer, the body faded before them.
      const siege = !boss && siegeFocus(world, v.wayfarer, rocks);
      focus.show = slam.length > 0 ? slam : boss ? fight : siege ? rocks : slam;
      // A recall's flight (game/session.ts): the aim glides close behind it.
      focus.glide = session.flight >= 0;
      cameraStats.slam = slams.last;
      return focus;
    };
  }, [session]);

  return (
    <section
      className="ww-play"
      data-sample={'problems' in sample ? '' : sample.name}
      data-sky={sky ?? ''}
      data-fading={fading ? '' : undefined}
    >
      <div ref={surface} className="ww-play-surface" data-testid="play-surface">
        {session ? (
          <GameCanvas
            follow={follow}
            sky={sky}
            arrive={!replayed && (!!journey || location.search.includes('arrive'))}
          >
            <CameraBridge hold={hold.current} />
            <LoadWatch />
            <SessionClock session={session} />
            <GameSound session={session} />
            <Ground map={session.world.map} />
            {look && !('problems' in sample) ? (
              <Landmarks id={look.landmark} anchors={sample.options.map.landmarks} />
            ) : null}
            <WayfarerActor session={session} />
            <LiftLight session={session} />
            <ColossusActor session={session} />
            <Contacts session={session} />
            <HollowCrowd session={session} />
            <BossActor session={session} />
            {look?.gate && !('problems' in sample) && sample.options.map.gate ? (
              <BossGate
                session={session}
                asset={look.gate}
                gate={sample.options.map.gate}
                route={sample.options.map.route}
              />
            ) : null}
            <SiteActors session={session} />
            <SiegeRocks session={session} />
            <Pickups session={session} />
            <WakeEffects session={session} />
            <CombatEffects feed={session} edge={edge.current} />
            <SkillEffects session={session} aim={aim} />
            {DevShapes ? (
              <Suspense fallback={null}>
                <DevShapes session={session} />
              </Suspense>
            ) : null}
          </GameCanvas>
        ) : (
          <p className="ww-play-problem" data-testid="play-problem">
            {t('ui.play.no_map')}
          </p>
        )}
        {session ? <HurtEdge hold={edge.current} /> : null}
        {session ? (
          <TouchControls input={input} side={side} skills={skills} markCost={markCost(session.world)} />
        ) : null}
        {session && DevPanel ? (
          <Suspense fallback={null}>
            <DevPanel session={session} />
          </Suspense>
        ) : null}
      </div>
      {session && !replayed ? <Lessons session={session} camera={hud.camera} input={input} /> : null}
      {session ? (
        <Hud session={session} {...hud} />
      ) : (
        <header className="ww-play-bar">
          <Button variant="secondary" icon="back" data-testid="leave" onClick={() => go('title')}>
            {t('ui.common.back')}
          </Button>
        </header>
      )}
    </section>
  );
}

/** The live Hollow nearest (x, z) within `within` m, or null: auto-aim set strong draws an aimed mark to it. */
function nearestHollow(world: World, x: number, z: number, within: number): { x: number; z: number } | null {
  const t = world.hollow.table;
  let best = -1;
  let bestD = within * within;
  for (let i = 0; i < t.count; i++) {
    if (!t.used[i]) continue;
    const d = ((t.x[i] ?? 0) - x) ** 2 + ((t.z[i] ?? 0) - z) ** 2;
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  }
  return best < 0 ? null : { x: t.x[best] ?? x, z: t.z[best] ?? z };
}
