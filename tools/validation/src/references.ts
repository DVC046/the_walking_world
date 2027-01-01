// References between content kinds (golden rule 2): every id a file names exists, and every available map
// can be built (a module of each of its route roles, a side module for each site's depth, in its region).
// Reads the data files directly, as content.ts does.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  Boon,
  Colossus,
  Discovery,
  Effect,
  Encounter,
  Enemy,
  Journey,
  Lesson,
  MapDef,
  MapModule,
  Upgrade,
  Wayfarer,
} from '@ww/shared/schemas';
import type { Problem } from './content.ts';
import { GAME_DATA, ROOT } from './paths.ts';

function load<T>(dir: string): { file: string; entry: T }[] {
  const abs = join(GAME_DATA, 'data', dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      try {
        return [{ file: join(abs, f), entry: JSON.parse(readFileSync(join(abs, f), 'utf8')) as T }];
      } catch {
        return []; // content.ts reports bad JSON
      }
    });
}

export function referenceProblems(): Problem[] {
  const problems: Problem[] = [];
  const ids = (dir: string) => new Set(load<{ id: string }>(dir).map((e) => e.entry.id));
  const known = {
    weapon: ids('weapons'),
    skill: ids('skills'),
    support: ids('supports'),
    structure: ids('structures'),
    upgrade: ids('upgrades'),
    enemy: ids('enemies'),
    resource: ids('resources'),
    discovery: ids('discoveries'),
    memory: ids('memories'),
    encounter: ids('encounters'),
    map: ids('maps'),
    region: ids('regions'),
    lesson: ids('lessons'),
  };
  const need = (file: string, what: keyof typeof known, id: string | undefined) => {
    if (id !== undefined && !known[what].has(id)) problems.push({ file, problem: `unknown ${what} "${id}"` });
  };
  const effects = (file: string, list: Effect[] | undefined) => {
    for (const e of list ?? []) if (e.kind === 'structure') need(file, 'structure', e.structure);
  };

  for (const { file, entry } of load<Wayfarer>('wayfarers')) {
    need(file, 'weapon', entry.weapon);
    for (const s of Object.values(entry.skills ?? {})) need(file, 'skill', s);
  }
  for (const { file, entry } of load<Colossus>('colossi'))
    for (const s of entry.supports ?? []) need(file, 'support', s);
  for (const { file, entry } of load<Upgrade>('upgrades')) {
    need(file, 'upgrade', entry.requires);
    for (const r of Object.keys(entry.cost ?? {})) need(file, 'resource', r);
    effects(file, entry.effects);
  }
  for (const { file, entry } of load<Boon>('boons')) {
    need(file, 'structure', entry.needsStructure);
    for (const rank of entry.ranks ?? []) effects(file, rank);
  }
  for (const { file, entry } of load<Enemy>('enemies')) {
    for (const d of entry.drops?.table ?? []) need(file, 'resource', d.resource);
    for (const p of entry.phases ?? []) for (const a of p.adds ?? []) need(file, 'enemy', a.enemy);
  }
  for (const { file, entry } of load<Discovery>('discoveries'))
    for (const r of entry.rewards ?? []) {
      if (r.kind === 'resource') need(file, 'resource', r.resource);
      if (r.kind === 'memory') need(file, 'memory', r.memory);
    }
  for (const { file, entry } of load<Encounter>('encounters'))
    for (const p of entry.phases ?? []) for (const g of p.groups ?? []) need(file, 'enemy', g.enemy);
  for (const { file, entry } of load<Lesson>('lessons')) need(file, 'lesson', entry.after);
  for (const { file, entry } of load<Journey>('journeys')) {
    need(file, 'region', entry.region);
    for (const m of entry.maps ?? []) need(file, 'map', m);
    if (typeof entry.unlock === 'object') need(file, 'map', entry.unlock.reached);
  }

  const modules = load<MapModule>('modules');
  for (const { file, entry } of modules) need(file, 'region', entry.region);
  for (const { file, entry } of load<MapDef>('maps')) {
    need(file, 'region', entry.region);
    need(file, 'encounter', entry.encounter);
    const standing = ['structure', 'prop'].some((c) =>
      existsSync(join(ROOT, 'assets', c, entry.landmark ?? '', 'asset.ts')),
    );
    if (entry.landmark && !standing)
      problems.push({
        file,
        problem: `landmark "${entry.landmark}" is no model of assets/structure or assets/prop`,
      });
    if (entry.gate && !existsSync(join(ROOT, 'assets', 'structure', entry.gate, 'asset.ts')))
      problems.push({ file, problem: `gate "${entry.gate}" is no model of assets/structure` });
    for (const s of entry.sites ?? []) {
      need(file, 'discovery', s.discovery);
      need(file, 'enemy', s.guard);
    }
    if (!entry.available) continue;
    const mine = modules.filter((m) => m.entry.region === entry.region);
    const roles = new Set(mine.map((m) => m.entry.role));
    for (const role of new Set(entry.slots ?? []))
      if (!roles.has(role)) problems.push({ file, problem: `no ${role} module in region ${entry.region}` });
    if ((entry.sites ?? []).length && !mine.some((m) => m.entry.kind === 'side'))
      problems.push({ file, problem: `no side module in region ${entry.region} for its sites` });
  }
  return problems;
}
