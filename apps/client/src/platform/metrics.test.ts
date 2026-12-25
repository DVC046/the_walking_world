import { PLAYERS, playOut, run } from '@ww/game-core';
import { MapMetrics } from '@ww/shared/schemas';
import { describe, expect, it, vi } from 'vitest';
import { playSample } from '../game/sample';
import { Session } from '../game/session';
import { createMeter, metered, summarize } from './meter';
import { installId, sendMetrics } from './metrics';

function options(search: string) {
  const s = playSample(search);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return s.options;
}

const STEPS = 1200;

/** A guardian's 20 seconds on the causeway with a crowd, metered as the play screen meters it. */
function played(search = '?play&crowd=8') {
  const opts = options(search);
  const meter = createMeter();
  const session = new Session(opts, metered(meter, PLAYERS.guardian('m')));
  for (let i = 0; i < STEPS; i++) session.tick();
  const of = { id: installId(), build: 'test', log: () => session.logText(), hash: () => session.hash() };
  return { opts, meter, session, of };
}

describe('the meter', () => {
  it('counts as the scripted players measure the same run', () => {
    const { opts, meter, session, of } = played();
    const m = summarize(meter, session.world, { leg: 0, legs: 1 }, of);
    const ref = playOut(opts, PLAYERS.guardian('m'), STEPS).measure;
    expect(m.marks).toBe(ref.marks);
    expect(m.fightMarks).toBe(ref.fightMarks);
    expect(m.quiet).toBeCloseTo(ref.quiet, 4);
    expect(m.outside).toBeCloseTo(ref.outside, 4);
    expect(m.recalls).toBe(ref.recalls);
    expect(m.seconds).toBe(STEPS / 60);
    expect(m.marks).toBeGreaterThan(0);
  });

  it('sums a map left from the pause in its schema, without a replay', () => {
    const { meter, session, of } = played();
    const m = summarize(meter, session.world, { leg: 1, legs: 3 }, of);
    expect(m.outcome).toBe('left');
    expect(m.replay).toBeUndefined();
    expect(MapMetrics.parse(m)).toEqual(m);
  });

  it('carries a fallen map’s replay, which replays to the same hash', () => {
    const { opts, meter, session, of } = played();
    // The hash is read before the fall is written in (the summary is in the hash): the replay's run has no such fall.
    const hash = session.hash();
    session.world.ended = true;
    session.world.objective.summary = {
      ...(session.world.objective.summary ?? { defeated: 0, lifted: 0 }),
      outcome: 'fallen',
      fell: 'wayfarer',
      steps: session.world.step,
    } as NonNullable<typeof session.world.objective.summary>;
    const m = summarize(meter, session.world, { leg: 0, legs: 1 }, { ...of, hash: () => hash });
    expect(MapMetrics.parse(m).fell).toBe('wayfarer');
    const replay = m.replay;
    if (!replay) throw new Error('no replay');
    expect(replay.seed).toBe(String(opts.seed));
    expect(run({ ...opts, log: replay.log }).hash).toBe(replay.hash);
  });
});

describe('sending', () => {
  const payload = (): MapMetrics => {
    const { meter, session, of } = played();
    return summarize(meter, session.world, { leg: 0, legs: 1 }, of);
  };

  it('sends nothing when off or when the build names no address', () => {
    const send = vi.fn(async () => new Response());
    const p = payload();
    expect(sendMetrics(p, { enabled: false, url: 'https://example.test/m', fetch: send })).toBe(false);
    expect(sendMetrics(p, { enabled: true, url: undefined, fetch: send })).toBe(false);
    expect(sendMetrics(p, { enabled: true, url: '', fetch: send })).toBe(false);
    expect(sendMetrics(p, { enabled: true, url: null, fetch: send })).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('posts one summary that matches its schema when on with an address; never one that does not', () => {
    const send = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response());
    const p = payload();
    expect(sendMetrics(p, { enabled: true, url: 'https://example.test/m', fetch: send })).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe('https://example.test/m');
    expect(init?.method).toBe('POST');
    expect(MapMetrics.parse(JSON.parse(String(init?.body)))).toEqual(p);
    expect(
      sendMetrics({ ...p, id: 'Not An Id' }, { enabled: true, url: 'https://x.test', fetch: send }),
    ).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps one random id per install', () => {
    const a = installId();
    expect(a).toMatch(/^[0-9a-f-]{16,36}$/);
    expect(installId()).toBe(a);
  });
});
