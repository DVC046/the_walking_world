// What a play session starts on (development: `/?play=<sample>`): a map built by worldgen from the game's modules,
// the game's content, a seed and the start. `causeway` is worldgen's sample (the Broken Causeway's shape); a map's
// id (`broken_causeway`, …) builds that map from its modules by the session's seed (worldgen's `assembleMap`, card
// M2.D1), with its encounter: the fixed layout without a seed or with `&layout=fixed` (the e2e that walk a known
// layout). A journey from the title plays its maps through journey.ts (card M3.C1), not this.
import type { Content, WorldOptions } from '@ww/game-core';
import {
  BOONS_BY_ID,
  COLOSSI,
  COLOSSI_BY_ID,
  DISCOVERIES_BY_ID,
  ENCOUNTERS,
  ENCOUNTERS_BY_ID,
  ENEMIES,
  ENEMIES_BY_ID,
  MAPS,
  MAPS_BY_ID,
  MEMORIES_BY_ID,
  MODULES,
  REGIONS,
  RESOURCES_BY_ID,
  SKILLS_BY_ID,
  STRUCTURES_BY_ID,
  SUPPORTS_BY_ID,
  UPGRADES_BY_ID,
  WAYFARERS,
  WAYFARERS_BY_ID,
  WEAPONS_BY_ID,
} from '@ww/game-data';
import type { Encounter, MapDef } from '@ww/shared/schemas';
import { assembleMap, causeway, type WalkMap } from '@ww/worldgen';

/** The sample `?play` takes when it names none. */
export const DEFAULT_SAMPLE = 'causeway';

export const GAME_CONTENT: Content = {
  wayfarers: WAYFARERS_BY_ID,
  weapons: WEAPONS_BY_ID,
  skills: SKILLS_BY_ID,
  colossi: COLOSSI_BY_ID,
  supports: SUPPORTS_BY_ID,
  structures: STRUCTURES_BY_ID,
  upgrades: UPGRADES_BY_ID,
  boons: BOONS_BY_ID,
  enemies: ENEMIES_BY_ID,
  resources: RESOURCES_BY_ID,
  discoveries: DISCOVERIES_BY_ID,
  memories: MEMORIES_BY_ID,
  encounters: ENCOUNTERS_BY_ID,
};

export interface Sample {
  readonly name: string;
  readonly options: WorldOptions & { readonly map: WalkMap };
  /**
   * The map's look from its data (card M3.C4): its sky, the landmark on its `L` anchors, the structure at its gate (card
   * M3.C2); null without one.
   */
  readonly look: Pick<MapDef, 'sky' | 'landmark' | 'gate'> | null;
  /** The map's name (a text key; the sample causeway its region's first map's), or null. */
  readonly title: string | null;
  /** How the map was laid out: by the seed, or the fixed layout (the sample causeway's always; a map's asked for). */
  readonly layout: Layout;
  /** `&crowd=<n>`'s count, or null (a replay names it again). */
  readonly crowd: number | null;
}

/** A map's layout: `seeded` by the session's seed (the default with one), or the `fixed` one. */
export type Layout = 'seeded' | 'fixed';

/**
 * The sample `?play=<name>` names (empty: the default) on the seed `&seed=` gives (none: `seed`, else `play/<name>`),
 * or the problems that stopped it. A map's layout follows that seed when one is given and `&layout=fixed` is not
 * (the sample causeway's is always fixed). The GameDriver replays a run in Node through this same function
 * (e2e/fixtures/replay.ts).
 */
export function playSample(search: string, seed?: string): Sample | { problems: string[] } {
  const params = new URLSearchParams(search);
  const name = params.get('play') || DEFAULT_SAMPLE;
  const wayfarer = WAYFARERS[0];
  const colossus = COLOSSI[0];
  if (!wayfarer || !colossus) return { problems: ['the content has no wayfarer or no colossus'] };
  const bodies = { wayfarer, colossus };
  const def = Object.hasOwn(MAPS_BY_ID, name) ? MAPS_BY_ID[name] : undefined;
  const region = REGIONS[0]?.id;
  const given = params.get('seed') || seed;
  const layout: Layout = def && given && params.get('layout') !== 'fixed' ? 'seeded' : 'fixed';
  const built =
    name === DEFAULT_SAMPLE
      ? region
        ? causeway(region, MODULES, bodies)
        : { map: null, problems: ['the content has no region'] }
      : def
        ? assembleMap({
            map: def,
            modules: MODULES,
            seed: layout === 'seeded' ? given : undefined,
            ...bodies,
          })
        : { map: null, problems: [`no sample or map '${name}'`] };
  if (!built.map || built.problems.length) return { problems: built.problems };
  // The map's script and look: the map's own, the sample causeway its region's first map's; `&crowd=<n>` a
  // crowd instead.
  const shown = def ?? MAPS.find((m) => m.region === region);
  const script = shown?.encounter;
  const crowd = crowdOf(params.get('crowd'), params.get('pursuers'));
  const encounter = crowd?.encounter.id ?? script;
  return {
    name,
    look: shown ? { sky: shown.sky, landmark: shown.landmark, gate: def?.gate } : null,
    title: shown?.name ?? null,
    layout,
    crowd: crowd?.crowd ?? null,
    options: {
      map: encounter ? { ...built.map, encounter } : built.map,
      content: crowd
        ? {
            ...GAME_CONTENT,
            encounters: { ...GAME_CONTENT.encounters, [crowd.encounter.id]: crowd.encounter },
          }
        : GAME_CONTENT,
      seed: given || `play/${name}`,
      start: {
        wayfarer: wayfarer.id,
        colossus: colossus.id,
        upgrades: heldOf(params.get('upgrades'), UPGRADES_BY_ID),
        boons: heldOf(params.get('held'), BOONS_BY_ID),
      },
    },
  };
}

/**
 * `&upgrades=<id>,…` and `&held=<boon id>,…` (development, card M4.C6): the run starts holding them, as a journey carries
 * a profile's upgrades (a turret on the colossus's back, Trail of Light); an id not in the content is left out.
 */
function heldOf(value: string | null, known: Readonly<Record<string, unknown>>): string[] {
  return (value ?? '').split(',').filter((id) => id !== '' && Object.hasOwn(known, id));
}

/** The most bodies a crowd sends (an encounter's group holds at most 60). */
export const CROWD_MAX = 60;

/**
 * `&crowd=<n>` (development, the frame-time check of card M1.C1): a script of one group of `n` swarm Hollow sent
 * ahead of the colossus at once, in place of the map's; `&pursuers=<m>` adds a group of `m` pursuers (the draw
 * count of card M3.C5; a replay keeps only the crowd). Null without a crowd.
 */
function crowdOf(value: string | null, more: string | null): { encounter: Encounter; crowd: number } | null {
  const n = Math.min(Math.trunc(Number(value)), CROWD_MAX);
  const m = Math.min(Math.max(0, Math.trunc(Number(more)) || 0), CROWD_MAX);
  const swarm = ENEMIES.find((e) => e.role === 'swarm');
  const pursuer = ENEMIES.find((e) => e.role === 'pursuer');
  const base = ENCOUNTERS[0];
  if (!(n > 0) || !swarm || !base) return null;
  const groups = [{ enemy: swarm.id, count: n, edge: 'ahead' as const }];
  if (m > 0 && pursuer) groups.push({ enemy: pursuer.id, count: m, edge: 'ahead' });
  const encounter: Encounter = {
    id: 'crowd',
    name: base.name,
    hint: base.hint,
    variation: 'pursuit',
    cap: n + (pursuer ? m : 0),
    phases: [{ at: 0, kind: 'wave', groups }],
  };
  return { encounter, crowd: n };
}
