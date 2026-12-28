// The fonts by weight: each declares its subsets with their unicode ranges, so a page downloads only
// the subsets its text uses (Latin for English).
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/nunito-sans/400.css';
import '@fontsource/nunito-sans/600.css';
import './ui/kit/tokens.css';
import './ui/kit/kit.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { useFlow } from './app/flow';
import { keepJourney } from './app/resume';
import { armMenuSounds } from './audio/menu';
import { audioStats } from './audio/stats';
import { devHandle } from './dev/live';
import { bossStats } from './game/boss/roar';
import { lastGrowl } from './game/hollow/growl';
import { currentSession, sessionCount } from './game/live';
import { lastMusicCue } from './game/wake/music';
import { currentProfile, openProfile, useSaves } from './platform/host';
import { serveOffline } from './platform/offline';
import { platform } from './platform/platform';
import { cameraHandle } from './rendering/camera/stats';
import { effectStats } from './rendering/effects/feed';
import { perfStats, sceneInventory } from './rendering/perf/stats';
import { probeFrames, useProbe } from './rendering/probe/probe-store';
import { adoptSettings } from './settings/settings';
import { paintInk } from './ui/kit/ink/ink';
import { followFlow } from './ui/loading/load-store';

if (import.meta.env.DEV) {
  // The development handle e2e and agents drive (docs/systems/testing.md#the-dev-handle).
  window.__game = {
    platform,
    flow: useFlow,
    /** The 3D renderer's probe (the title's or the game canvas's): its backend (`pending` until the first frame) and frames drawn. */
    renderer: () => ({ backend: useProbe.getState().backend, frames: probeFrames() }),
    /** The game canvas's numbers: frame time, draw calls, triangles, pixel ratio (rendering/perf/stats.ts). */
    perf: perfStats,
    /** What the game canvas draws now, object by object: in view, shadows, transparents, by the scene's parts (card M5.D6). */
    scene: sceneInventory,
    /** The session on screen in brief (game/session.ts `Projection`), or null off the play screen. */
    play: () => currentSession()?.projection() ?? null,
    /** The first journey's lessons in the session on screen (card M5.C5): taught, called, over, the one under way. */
    lessons: () => {
      const l = currentSession()?.world.lessons;
      if (!l) return null;
      const ids = (marks: Uint8Array) => l.list.filter((_, i) => marks[i]).map((x) => x.id);
      return {
        list: l.list.map((x) => x.id),
        called: ids(l.called),
        over: ids(l.over),
        current: l.list[l.current]?.id ?? null,
        shown: l.shown,
        seen: [...l.seen],
      };
    },
    /** The session's input log as text, and the hash of its world now: with the sample they replay the run. */
    log: () => currentSession()?.logText() ?? null,
    hash: () => currentSession()?.hash() ?? null,
    /** Sessions on screen (0 or 1) and entered since the page loaded. */
    sessions: sessionCount,
    /** What the combat effects drew in the last frame: warnings on the ground, arcs, ash, the hurt edge. */
    effects: effectStats,
    /** The follow camera: its frame, moments and where the Wayfarer and the last slam fall on screen; the boss frame's hook. */
    camera: cameraHandle,
    /** The music's last thinning cue by the Wayfarer's band (game/wake/music.ts), which the audio thins by. */
    music: lastMusicCue,
    /** The last guard's growl (a roused guard, game/hollow/growl.ts) and how many this session (the audio plays it). */
    growl: lastGrowl,
    /** The boss's last roar and how many (game/boss/roar.ts), and what its actor and the gate drew in the last frame. */
    boss: bossStats,
    /** The sound: touched, the context, the volumes, the music playing and the cues heard this session (audio/stats.ts). */
    audio: audioStats,
    /** The profile as it stands this visit, and whether it is saved (docs/systems/host.md). */
    profile: currentProfile,
    saves: () => useSaves.getState(),
    /** The dev panel's cheat script and the events seen (dev/live.ts). */
    dev: devHandle,
  };
}

// The profile (and with it the settings) before the first render: the language is known from the first word, and
// whether the first journey begun opens on the awakening (card M4.C4).
const profile = await openProfile();
adoptSettings(profile.settings);
armMenuSounds();
useFlow.setState({ awakened: profile.awakening });
// The journey saved at the rest between maps, cleared at its end (ADR 0025).
keepJourney();
// The website's chunk starts at once, while the profile opens: its first paint waits on nothing else.
if (useFlow.getState().screen === 'site') void import('./ui/site/Site');
// Each opening of the play screen is a new load for its loading screen (docs/systems/site.md#the-loading-screen).
followFlow();
// Offline play and updates at the title (card M5.D1): a production build on the web only.
serveOffline();
// The brush layer (ADR 0026) once the title has drawn: out of the first load.
paintInk();

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
