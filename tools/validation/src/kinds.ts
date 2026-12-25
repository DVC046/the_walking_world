// Content kinds: each folder under packages/game-data/data/ with its schema. Adding a kind is one
// entry here (the registry, the JSON Schema and validation follow). References between kinds are
// checked in references.ts.
import {
  Boon,
  Colossus,
  Discovery,
  Encounter,
  Enemy,
  Journey,
  Lesson,
  LocaleMeta,
  MapDef,
  MapModule,
  Memory,
  moduleProblems,
  Region,
  Resource,
  Skill,
  Sound,
  Structure,
  Support,
  Upgrade,
  Wayfarer,
  Weapon,
} from '@ww/shared/schemas';
import type { z } from 'zod';

export interface Kind {
  /** Folder under packages/game-data/data/. */
  dir: string;
  /** The schema's export name in @ww/shared/schemas (the registry imports it by this name). */
  schemaName: string;
  schema: z.ZodType;
  /** The registry's export (an array) and its by-id map. */
  exportName: string;
  byIdName: string;
  /** JSON Schema file name under packages/game-data/schemas/. */
  jsonSchema: string;
  /** Checks beyond the schema (shape rules), on the parsed entry. */
  check?: (entry: never) => string[];
}

const kind = (
  dir: string,
  schemaName: string,
  schema: z.ZodType,
  plural: string,
  jsonSchema: string,
): Kind => ({
  dir,
  schemaName,
  schema,
  exportName: plural,
  byIdName: `${plural}_BY_ID`,
  jsonSchema,
});

export const KINDS: Kind[] = [
  kind('wayfarers', 'Wayfarer', Wayfarer, 'WAYFARERS', 'wayfarer'),
  kind('weapons', 'Weapon', Weapon, 'WEAPONS', 'weapon'),
  kind('skills', 'Skill', Skill, 'SKILLS', 'skill'),
  kind('colossi', 'Colossus', Colossus, 'COLOSSI', 'colossus'),
  kind('supports', 'Support', Support, 'SUPPORTS', 'support'),
  kind('structures', 'Structure', Structure, 'STRUCTURES', 'structure'),
  kind('upgrades', 'Upgrade', Upgrade, 'UPGRADES', 'upgrade'),
  kind('boons', 'Boon', Boon, 'BOONS', 'boon'),
  kind('enemies', 'Enemy', Enemy, 'ENEMIES', 'enemy'),
  kind('resources', 'Resource', Resource, 'RESOURCES', 'resource'),
  kind('discoveries', 'Discovery', Discovery, 'DISCOVERIES', 'discovery'),
  kind('memories', 'Memory', Memory, 'MEMORIES', 'memory'),
  kind('encounters', 'Encounter', Encounter, 'ENCOUNTERS', 'encounter'),
  { ...kind('modules', 'MapModule', MapModule, 'MODULES', 'module'), check: moduleProblems },
  kind('maps', 'MapDef', MapDef, 'MAPS', 'map'),
  kind('regions', 'Region', Region, 'REGIONS', 'region'),
  kind('journeys', 'Journey', Journey, 'JOURNEYS', 'journey'),
  kind('lessons', 'Lesson', Lesson, 'LESSONS', 'lesson'),
  kind('sounds', 'Sound', Sound, 'SOUNDS', 'sound'),
];

/** Extra JSON Schemas for files that are not content kinds. */
export const EXTRA_SCHEMAS: { name: string; schema: z.ZodType }[] = [
  { name: 'locale-meta', schema: LocaleMeta },
];
