// The one piece of music playing (docs/systems/audio.md#in-the-game): by moment, cross-faded when the moment changes,
// its mood changed as it plays, its footfall layers on the colossus's steps, and the strike motif played over it. A
// screen names its moment with `useMusic` (the title, a memory, the story's beats); the play screen's audio (game.ts)
// names the map's. Asked before the first touch, it starts on that touch.
import { SOUNDS } from '@ww/game-data';
import type { Music, MusicMoment } from '@ww/shared/schemas';
import { useEffect } from 'react';
import { bus } from './mixer';
import { CALM, type MusicMood } from './plan';
import { type PlayingMusic, playMusic } from './synth';

/** A moment's piece fades out over this many seconds as the next fades in. */
const CROSS = 1.2;

interface Current {
  moment: MusicMoment;
  piece: Music;
  playing: PlayingMusic;
  fade: GainNode;
}

let current: Current | null = null;
let wanted: MusicMoment | null = null;
let mood: MusicMood = CALM;

function pieceFor(moment: MusicMoment): Music | undefined {
  return SOUNDS.find((s): s is Music => s.kind === 'music' && s.moment === moment);
}

function fadeOut(c: Current): void {
  const ctx = c.fade.context;
  const now = ctx.currentTime;
  c.fade.gain.cancelScheduledValues(now);
  c.fade.gain.setValueAtTime(c.fade.gain.value, now);
  c.fade.gain.linearRampToValueAtTime(0, now + CROSS);
  setTimeout(() => c.playing.stop(), CROSS * 1000);
}

function start(moment: MusicMoment): void {
  const piece = pieceFor(moment);
  const out = bus('music');
  if (!piece || !out) return;
  const fade = out.context.createGain();
  fade.connect(out);
  const now = out.context.currentTime;
  fade.gain.setValueAtTime(current ? 0 : 1, now);
  if (current) fade.gain.linearRampToValueAtTime(1, now + CROSS);
  if (current) fadeOut(current);
  current = { moment, piece, playing: playMusic(piece, mood, { dest: fade }), fade };
}

/** Plays a moment's piece (null: none), cross-fading from what plays; the same moment goes on untouched. */
export function setMusic(moment: MusicMoment | null): void {
  wanted = moment;
  if (current && current.moment === moment) return;
  if (moment === null) {
    if (current) fadeOut(current);
    current = null;
    return;
  }
  start(moment);
}

/** The music's mood (thinness, rise): heard at once on what plays and kept for what comes. */
export function setMood(next: MusicMood): void {
  if (next.thin === mood.thin && next.rise === mood.rise) return;
  mood = { ...next };
  current?.playing.setMood(mood);
}

/** A footfall of the colossus: the piece's footfall layers sound. */
export function musicFootfall(): void {
  current?.playing.footfall();
}

/** A short piece played once over the music (the colossus's strike motif). */
export function playSting(moment: MusicMoment): void {
  const piece = pieceFor(moment);
  const out = bus('music');
  if (piece && out) playMusic(piece, CALM, { dest: out });
}

/** What plays, for the dev handle. */
export function musicNow(): { moment: MusicMoment | null; wanted: MusicMoment | null; mood: MusicMood } {
  return { moment: current?.moment ?? null, wanted, mood: { ...mood } };
}

/** A screen's music while it is shown; leaving it lets the music go unless another screen has named its own. */
export function useMusic(moment: MusicMoment): void {
  useEffect(() => {
    setMood(CALM);
    setMusic(moment);
    return () => {
      if (wanted === moment) setMusic(null);
    };
  }, [moment]);
}

if (typeof window !== 'undefined') {
  // Asked before the first touch: it starts on it (after synth.ts has seen the touch: its listener came first).
  const touch = (): void => {
    if (wanted && !current) start(wanted);
    if (current) {
      window.removeEventListener('pointerdown', touch, true);
      window.removeEventListener('keydown', touch, true);
    }
  };
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);
}
