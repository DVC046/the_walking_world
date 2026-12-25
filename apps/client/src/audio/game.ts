// The game's audio (docs/systems/audio.md#in-the-game): each frame it hears the session's events and plays the cues
// they call (`cuesFor`), placed by the distance from the Wayfarer and across the screen (place.ts), on the bus of
// their group; it holds the loops (the core's hum for the whole map, following the colossus; the wind from leaving the
// Wake to coming back) and the map's music (score.ts). The hooks that waited for it are heard here: the guard's growl
// (game/hollow/growl.ts), the boss's roar (game/boss/roar.ts) and the music's thinning by band (game/wake/music.ts).
// It plays through an `AudioOut`: Web Audio in the game (`webOut`), a recorder in the tests.
import type { SimEvent, World } from '@ww/game-core';
import { SOUNDS } from '@ww/game-data';
import type { MusicMoment, Sound, SoundCue } from '@ww/shared/schemas';
import { listenRoars } from '../game/boss/roar';
import { listenGrowls } from '../game/hollow/growl';
import { listenMusic } from '../game/wake/music';
import { busOf } from './mixer';
import { musicFootfall, playSting, setMood, setMusic } from './music';
import { type Placed, place, Throttle } from './place';
import { cuesFor, type MusicMood } from './plan';
import { Score } from './score';
import { cueAt, type Voice } from './voice';

/** Where the sound goes: the tests record it, the game plays it. */
export interface AudioOut {
  /** Starts a cue at a place; a loop's voice is moved and stopped through what it returns. */
  cue(cue: SoundCue, at: Placed): Voice;
  music(moment: MusicMoment, mood: MusicMood): void;
  footfall(): void;
  sting(moment: MusicMoment): void;
  /** The map is over: its music lets go. */
  end(): void;
}

export const webOut: AudioOut = {
  cue: (cue, at) => cueAt(cue, busOf(cue.group), at),
  music: (moment, mood) => {
    setMood(mood);
    setMusic(moment);
  },
  footfall: musicFootfall,
  sting: playSting,
  end: () => setMusic(null),
};

const NONE: Sound[] = [];

/** The client's moment a map in play calls (the core's hum: CLIENT_MOMENTS, plan.ts). */
const IN_PLAY = 'in_play';
/** What ends a loop that an event started: the wind, called by leaving the Wake, stops on coming back. */
const LOOP_ENDS: Record<string, string> = { wake_left: 'wake_entered' };
/** Events the hooks give (their listeners play them), so the frame's own pass skips them. */
const BY_HOOK = new Set(['hollow_roused', 'boss_roared']);

interface Loop {
  cue: SoundCue;
  voice: Voice;
  /** The event that ends it ('' for the whole map). */
  until: string;
  /** Follows the colossus (a colossus's loop) or stands with the hearer. */
  follows: boolean;
}

/** The last session's numbers, for the dev handle and the e2e (`window.__game.audio()`). */
const heard = { cues: 0, last: '', byId: new Map<string, number>(), loops: [] as string[], moment: '' };

export function audioHeard(): {
  cues: number;
  last: string;
  byId: Record<string, number>;
  loops: string[];
  moment: string;
} {
  return {
    cues: heard.cues,
    last: heard.last,
    byId: Object.fromEntries(heard.byId),
    loops: [...heard.loops],
    moment: heard.moment,
  };
}

export class GameAudio {
  private readonly score = new Score();
  private readonly throttle = new Throttle();
  private readonly loops: Loop[] = [];
  private readonly unlisten: (() => void)[];
  private hx = 0;
  private hz = 0;
  private cx = 0;
  private cz = 0;
  private now = 0;
  private started = false;
  private bandSeen = false;
  private moodShown: MusicMood = { thin: -1, rise: -1 };
  private momentShown = '';

  private readonly out: AudioOut;
  /** The cues by the events and moments that call them: a frame of many events looks up only their own. */
  private readonly byEvent: Map<string, Sound[]>;

  constructor(out: AudioOut = webOut, sounds: readonly Sound[] = SOUNDS) {
    this.out = out;
    this.byEvent = new Map();
    for (const s of sounds)
      if (s.kind === 'cue')
        for (const on of s.on ?? []) {
          const list = this.byEvent.get(on.event) ?? [];
          if (!list.includes(s)) list.push(s);
          this.byEvent.set(on.event, list);
        }
    heard.cues = 0;
    heard.last = '';
    heard.byId.clear();
    heard.loops = [];
    heard.moment = '';
    this.unlisten = [
      listenGrowls((g) => this.call('hollow_roused', g.enemy, g.x, g.z)),
      listenRoars((r) => this.call('boss_roared', r.enemy, r.x, r.z)),
      listenMusic((m) => {
        this.score.thin = m.thin;
        // A map begun outside the Wake has no `wake_left` to come: its wind blows from the start.
        if (!this.bandSeen && m.band !== 'wake') this.call('wake_left', undefined, this.hx, this.hz);
        this.bandSeen = true;
      }),
    ];
  }

  /** One rendered frame: the hearer where the Wayfarer stands, the events of the steps run, the music and the loops. */
  frame(world: World, events: readonly SimEvent[], dt: number): void {
    this.now += dt;
    this.hx = world.wayfarer.x;
    this.hz = world.wayfarer.z;
    this.cx = world.colossus.x;
    this.cz = world.colossus.z;
    this.throttle.frame();
    if (!this.started) {
      this.started = true;
      this.call(IN_PLAY, undefined, this.cx, this.cz);
    }
    let sting = false;
    for (const e of events) {
      if (this.score.read(e)) sting = true;
      if (e.type === 'footfall') this.out.footfall();
      this.endLoops(e.type);
      if (!BY_HOOK.has(e.type)) this.call(e.type, e.ref, e.x, e.z);
    }
    if (sting) this.out.sting('strike');
    const mood = this.score.mood();
    if (
      this.score.moment !== this.momentShown ||
      mood.thin !== this.moodShown.thin ||
      mood.rise !== this.moodShown.rise
    ) {
      this.momentShown = this.score.moment;
      this.moodShown = mood;
      heard.moment = this.score.moment;
      this.out.music(this.score.moment, mood);
    }
    for (const l of this.loops) {
      const at = this.placeAt(l.cue, l.follows ? this.cx : this.hx, l.follows ? this.cz : this.hz);
      // A loop asked for before the first touch starts once sound can.
      if (l.voice.live) l.voice.place(at);
      else l.voice = this.out.cue(l.cue, at);
    }
  }

  /** The map is over or the screen left: the loops and the music stop, the hooks are no longer heard. */
  dispose(): void {
    for (const l of this.loops) l.voice.stop();
    this.loops.length = 0;
    heard.loops = [];
    for (const u of this.unlisten) u();
    this.out.end();
  }

  private placeAt(cue: SoundCue, x: number, z: number): Placed {
    return place(x - this.hx, z - this.hz, cue.range);
  }

  /** Plays the cues an event (or a moment) calls at a place. */
  private call(event: string, ref: string | undefined, x: number, z: number): void {
    const d = Math.hypot(x - this.hx, z - this.hz);
    for (const cue of cuesFor(this.byEvent.get(event) ?? NONE, event, ref, d)) {
      if (cue.loop) {
        this.startLoop(cue, event);
        continue;
      }
      if (!this.throttle.admit(cue, this.now)) continue;
      const at = this.placeAt(cue, x, z);
      if (at.gain <= 0) continue;
      this.out.cue(cue, at);
      this.count(cue.id);
    }
  }

  private startLoop(cue: SoundCue, event: string): void {
    if (this.loops.some((l) => l.cue.id === cue.id)) return;
    const follows = cue.group === 'colossus';
    const voice = this.out.cue(
      cue,
      this.placeAt(cue, follows ? this.cx : this.hx, follows ? this.cz : this.hz),
    );
    this.loops.push({ cue, voice, until: LOOP_ENDS[event] ?? '', follows });
    heard.loops = this.loops.map((l) => l.cue.id);
    this.count(cue.id);
  }

  private endLoops(event: string): void {
    for (let i = this.loops.length - 1; i >= 0; i--) {
      const l = this.loops[i] as Loop;
      if (l.until !== event) continue;
      l.voice.stop();
      this.loops.splice(i, 1);
      heard.loops = this.loops.map((o) => o.cue.id);
    }
  }

  private count(id: string): void {
    heard.cues++;
    heard.last = id;
    heard.byId.set(id, (heard.byId.get(id) ?? 0) + 1);
  }
}
