// The registry trusts its content (M5.D7): `pnpm gen` parses each file with its schema and writes
// the output, so a page load runs no Zod. Node's tests still parse it here.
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
import { describe, expect, it } from 'vitest';
import { LOCALE_META } from './generated/locales';
import * as registry from './generated/registry';

/** Each array the registry exports, with its schema. A new kind fails the first test until it is added. */
const SCHEMAS: Record<string, { parse(value: unknown): unknown }> = {
  WAYFARERS: Wayfarer,
  WEAPONS: Weapon,
  SKILLS: Skill,
  COLOSSI: Colossus,
  SUPPORTS: Support,
  STRUCTURES: Structure,
  UPGRADES: Upgrade,
  BOONS: Boon,
  ENEMIES: Enemy,
  RESOURCES: Resource,
  DISCOVERIES: Discovery,
  MEMORIES: Memory,
  ENCOUNTERS: Encounter,
  MODULES: MapModule,
  MAPS: MapDef,
  REGIONS: Region,
  JOURNEYS: Journey,
  LESSONS: Lesson,
  SOUNDS: Sound,
};

// The package has no Node types: what the test needs is typed here (as game-core's run.test does).
const NODE_FS = 'node:fs';
const NODE_URL = 'node:url';
type NodeFs = { readFileSync(path: string, encoding: 'utf8'): string };
type NodeUrl = { fileURLToPath(url: string): string };

describe('the generated registry', () => {
  it('holds every kind as its schema outputs it', () => {
    const arrays = Object.keys(registry).filter((k) => !k.endsWith('_BY_ID'));
    expect(arrays.sort()).toEqual(Object.keys(SCHEMAS).sort());
    for (const [name, schema] of Object.entries(SCHEMAS)) {
      const entries = (registry as unknown as Record<string, readonly unknown[]>)[name] ?? [];
      expect(entries.length, name).toBeGreaterThan(0);
      for (const entry of entries) expect(schema.parse(entry), name).toEqual(entry);
    }
    for (const meta of Object.values(LOCALE_META)) expect(LocaleMeta.parse(meta)).toEqual(meta);
  });

  it('runs no schema on a page load', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;
    const { fileURLToPath } = (await import(/* @vite-ignore */ NODE_URL)) as NodeUrl;
    const here = fileURLToPath((import.meta as unknown as { url: string }).url);
    for (const file of ['registry.ts', 'locales.ts']) {
      const source = fs.readFileSync(here.replace(/registry\.test\.ts$/, `generated/${file}`), 'utf8');
      expect(source, file).not.toMatch(/(?<!JSON)\.parse\(/);
      expect(source, file).not.toMatch(/^import \{[^}]*\b[A-Z]\w*\b[^}]*\} from '@ww\/shared\/schemas'/m);
    }
  });
});
