// `pnpm i18n:report` — unused keys, missing keys per locale, long translations (a warning: exits 0;
// `--quiet`, in `check:fast`, prints its one line, marked ⚠ when it found something).
// `pnpm i18n:export <code> [--csv]` — the translator kit for a locale → .build/i18n/<code>.xlf|.csv, with
// each key's screens and their screenshots (.build/i18n/screens/) when the pseudo-locale e2e has run.
// `pnpm i18n:freeze [--check]` — takes the MVP's string freeze, or checks the source against it.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { loadLocales, type Problem } from './content.ts';
import {
  collectUsage,
  type ExportUnit,
  type Freeze,
  freezeDiff,
  report,
  type ScreenContext,
  screensByKey,
  summary,
  toCsv,
  toXliff,
  usedIn,
} from './i18n.ts';
import { ROOT, walk } from './paths.ts';

const [command = 'report', ...rest] = process.argv.slice(2);
const problems: Problem[] = [];
const locales = loadLocales(problems);
const en = locales.find((l) => l.code === 'en');
if (!en) throw new Error('the source locale en is missing');

const sources = [
  ...walk('apps', (n) => /\.(ts|tsx)$/.test(n) && !n.includes('.test.')),
  ...walk('packages', (n) => /\.(ts|tsx)$/.test(n) && !n.includes('.test.')),
  ...walk('packages/game-data/data', (n) => n.endsWith('.json')),
].map((file) => ({ file, text: readFileSync(join(ROOT, file), 'utf8') }));
const usage = collectUsage(sources);
/** A path from the root, with forward slashes on every platform. */
const shown = (path: string) => relative(ROOT, path).split(sep).join('/');

if (command === 'report') {
  const r = report(
    en.catalog,
    locales.filter((l) => l.code !== 'en'),
    usage,
  );
  const quiet = rest.includes('--quiet');
  const { line, findings } = summary(r);
  if (!quiet) console.log(line);
  else if (findings === 0) console.log(`✔ ${line}`);
  else console.log(`⚠ ${line} (a warning; \`pnpm i18n:report\` lists them)`);
  if (!quiet) {
    for (const k of r.unused) console.log(`  unused  ${k}`);
    for (const l of r.locales) {
      for (const k of l.missing.slice(0, 20)) console.log(`  ${l.code} missing  ${k}`);
      for (const k of l.long.slice(0, 20)) console.log(`  ${l.code} long ×${k.ratio.toFixed(2)}  ${k.key}`);
    }
  }
} else if (command === 'export') {
  const code = rest.find((a) => !a.startsWith('--'));
  if (!code || code === 'en') {
    console.error('usage: pnpm i18n:export <code> [--csv]  (a target locale, not en)');
    process.exit(1);
  }
  const target = locales.find((l) => l.code === code);
  // The pseudo-locale e2e's context: which keys each screen shows, and its screenshot.
  const contextDir = join(ROOT, '.build', 'i18n', 'context');
  const contexts: ScreenContext[] = existsSync(contextDir)
    ? readdirSync(contextDir)
        .filter((n) => n.endsWith('.json'))
        .sort()
        .map((n) => JSON.parse(readFileSync(join(contextDir, n), 'utf8')) as ScreenContext)
    : [];
  const screens = screensByKey(contexts);
  const units: ExportUnit[] = Object.keys(en.catalog)
    .sort()
    .map((key) => ({
      key,
      file: en.files[key] ?? 'unknown.json',
      source: en.catalog[key] as string,
      target: target?.catalog[key],
      where: usedIn(key, usage),
      screens: screens.get(key) ?? [],
    }));
  const csv = rest.includes('--csv');
  const dir = join(ROOT, '.build', 'i18n');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${code}.${csv ? 'csv' : 'xlf'}`);
  writeFileSync(file, csv ? toCsv(units) : toXliff(code, units));
  // The screenshots the notes name, beside the file.
  const shots = join(dir, 'screens');
  mkdirSync(shots, { recursive: true });
  let copied = 0;
  for (const c of contexts) {
    const from = join(ROOT, c.screenshot);
    if (!existsSync(from)) continue;
    copyFileSync(from, join(shots, c.screenshot.split('/').pop() as string));
    copied++;
  }
  const done = units.filter((u) => u.target !== undefined).length;
  const seen = units.filter((u) => u.screens?.length).length;
  console.log(
    `i18n export ${code}: ${units.length} units (${done} translated, ${seen} with a screen) → ${shown(file)}; ${copied} screenshots → ${shown(shots)}`,
  );
  if (contexts.length === 0) console.log('  no context yet: run `pnpm e2e i18n.spec` for the screens');
} else if (command === 'freeze') {
  // The demo's string freeze: the source text as it stands, kept in packages/i18n/freeze/mvp.json.
  const file = join(ROOT, 'packages', 'i18n', 'freeze', 'mvp.json');
  if (!rest.includes('--check')) {
    mkdirSync(join(ROOT, 'packages', 'i18n', 'freeze'), { recursive: true });
    const sorted = Object.fromEntries(
      Object.keys(en.catalog)
        .sort()
        .map((k) => [k, en.catalog[k] as string]),
    );
    writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(`i18n freeze: ${Object.keys(sorted).length} source strings frozen → ${shown(file)}`);
  } else if (!existsSync(file)) {
    console.log("i18n freeze: none taken yet (`pnpm i18n:freeze` takes it at the MVP's string freeze)");
  } else {
    const d = freezeDiff(JSON.parse(readFileSync(file, 'utf8')) as Freeze, en.catalog);
    const n = d.added.length + d.changed.length + d.removed.length;
    console.log(
      `i18n freeze: ${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed since the freeze`,
    );
    for (const k of d.added) console.log(`  added    ${k}`);
    for (const k of d.changed) console.log(`  changed  ${k}`);
    for (const k of d.removed) console.log(`  removed  ${k}`);
    if (n > 0) process.exit(1);
  }
} else {
  console.error(`unknown command "${command}" (report | export | freeze)`);
  process.exit(1);
}
