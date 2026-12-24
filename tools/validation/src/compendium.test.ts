// The Compendium (docs/game/compendium/README.md): every model the game data names (the Wayfarer, its weapon, the
// colossus, an upgrade's attachment, a structure, an enemy, a pickup, a discovery site) has an entry from which its
// detailed version can be made: facts, now, redesign, image prompt, 3D prompt.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSET_CATEGORIES, MATERIAL_SLOTS } from '@ww/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { ROOT } from './paths.ts';

const DIR = join(ROOT, 'docs', 'game', 'compendium');
const DATA = join(ROOT, 'packages', 'game-data', 'data');
/** What a text-to-3D tool takes. */
const PROMPT_3D_MAX = 2_000;
const PARTS = ['Now', 'Redesign', 'Image prompt', '3D prompt'];

interface Entry {
  title: string;
  id: string;
  facts: string;
  text: string;
}

/** The `## Title` sections whose first line names an id and an asset category. */
function entries(file: string): Entry[] {
  const text = readFileSync(join(DIR, file), 'utf8').replace(/\r\n/g, '\n');
  return text
    .split(/^## /m)
    .slice(1)
    .flatMap((section) => {
      const [title = '', ...rest] = section.split('\n');
      const body = rest.join('\n').trim();
      const facts = body.split('\n\n')[0] ?? '';
      const id = facts.match(/^`([a-z0-9_]+)` · /)?.[1];
      const isModel = ASSET_CATEGORIES.some((c) => facts.includes(`· ${c} ·`));
      return id && isModel ? [{ title, id, facts, text: body }] : [];
    });
}

const all = readdirSync(DIR)
  .filter((f) => f.endsWith('.md') && f !== 'README.md')
  .flatMap(entries);

/** The asset ids a kind's files name: `asset`, an upgrade's `shows.asset`, or a map's `landmark`. */
const assets = (kind: string): string[] =>
  existsSync(join(DATA, kind))
    ? readdirSync(join(DATA, kind)).map((f) => {
        const entry = JSON.parse(readFileSync(join(DATA, kind, f), 'utf8'));
        return (entry.asset ?? entry.shows?.asset ?? entry.landmark) as string;
      })
    : [];

describe('the Compendium', () => {
  it('has an entry for every model the data names', () => {
    const known = new Set(all.map((e) => e.id));
    const named = [
      'wayfarers',
      'weapons',
      'colossi',
      'structures',
      'upgrades',
      'enemies',
      'resources',
      'discoveries',
      'maps',
    ]
      .flatMap(assets)
      .filter(Boolean);
    expect(named.length).toBeGreaterThan(15);
    expect(named.filter((id) => !known.has(id))).toEqual([]);
  });

  it('gives each entry its four parts, with a 3D prompt a tool accepts', () => {
    const problems = all.flatMap((e) => {
      const missing = PARTS.filter((p) => !e.text.includes(`- **${p}:**`)).map((p) => `${e.id}: no ${p}`);
      const prompt = e.text.split('- **3D prompt:**')[1]?.split('\n- **')[0]?.trim() ?? '';
      return prompt.length > PROMPT_3D_MAX ? [...missing, `${e.id}: 3D prompt ${prompt.length}`] : missing;
    });
    expect(problems).toEqual([]);
  });

  it('names only slots of the material library', () => {
    const slots = new Set<string>(MATERIAL_SLOTS);
    const unknown = all.flatMap((e) => {
      const list = e.facts.replace(/\n/g, ' ').match(/slots: ([^·]+)/)?.[1] ?? '';
      return [...list.matchAll(/`([a-z_]+)`/g)].map((m) => m[1] as string).filter((s) => !slots.has(s));
    });
    expect(unknown).toEqual([]);
  });

  it('names every id once', () => {
    const seen = all.map((e) => e.id);
    expect(seen.filter((id, i) => seen.indexOf(id) !== i)).toEqual([]);
    expect(seen.length).toBeGreaterThan(15);
  });
});
