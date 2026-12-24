// Content validation (`pnpm content:validate`, and the content test): schemas, ids, text keys and
// the locale catalogs. Reads the data files directly, so it also reports what the registry cannot load.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isFontStack, messageArguments } from '@ww/i18n';
import { LocaleCatalog, LocaleMeta, TextKey } from '@ww/shared/schemas';
import { KINDS } from './kinds.ts';
import { GAME_DATA } from './paths.ts';
import { referenceProblems } from './references.ts';

export interface Problem {
  file: string;
  problem: string;
}

const isTextKey = (v: string) => TextKey.safeParse(v).success;

/** Every dotted lowercase string in a content entry is a text key (docs/systems/i18n.md). */
function textKeys(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    if (isTextKey(value)) out.push(value);
  } else if (Array.isArray(value)) {
    for (const v of value) textKeys(v, out);
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) if (k !== '$schema') textKeys(v, out);
  }
  return out;
}

function readJson(file: string, problems: Problem[]): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    problems.push({ file, problem: `not valid JSON: ${(e as Error).message}` });
    return undefined;
  }
}

export interface LocaleSet {
  code: string;
  catalog: Record<string, string>;
  /** The file (`ui.json` …) each key lives in. */
  files: Record<string, string>;
  meta?: LocaleMeta;
}

export function loadLocales(problems: Problem[]): LocaleSet[] {
  const dir = join(GAME_DATA, 'locales');
  const out: LocaleSet[] = [];
  for (const code of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const metaFile = join(dir, code, 'meta.json');
    if (!existsSync(metaFile)) {
      problems.push({ file: join(dir, code), problem: 'a locale folder needs meta.json' });
      continue;
    }
    const meta = LocaleMeta.safeParse(readJson(metaFile, problems));
    if (!meta.success) problems.push({ file: metaFile, problem: meta.error.message });
    else if (meta.data.code !== code)
      problems.push({ file: metaFile, problem: `code "${meta.data.code}" ≠ folder "${code}"` });
    for (const font of meta.success ? meta.data.fonts : []) {
      if (!isFontStack(font))
        problems.push({
          file: metaFile,
          problem: `unknown font stack "${font}" (packages/i18n/src/fonts.ts)`,
        });
    }
    const catalog: Record<string, string> = {};
    const files: Record<string, string> = {};
    for (const f of readdirSync(join(dir, code)).filter((n) => n.endsWith('.json') && n !== 'meta.json')) {
      const file = join(dir, code, f);
      const parsed = LocaleCatalog.safeParse(readJson(file, problems));
      if (!parsed.success) {
        problems.push({ file, problem: parsed.error.message });
        continue;
      }
      for (const [key, message] of Object.entries(parsed.data)) {
        if (key in catalog) problems.push({ file, problem: `key ${key} is defined in two files of ${code}` });
        catalog[key] = message;
        files[key] = f;
        try {
          messageArguments(message);
        } catch (e) {
          problems.push({ file, problem: `${key}: ${(e as Error).message}` });
        }
      }
    }
    out.push({ code, catalog, files, ...(meta.success ? { meta: meta.data } : {}) });
  }
  return out;
}

export function validateContent(): Problem[] {
  const problems: Problem[] = [];
  const locales = loadLocales(problems);
  const en = locales.find((l) => l.code === 'en');
  if (!en)
    return [...problems, { file: 'packages/game-data/locales', problem: 'the source locale en is missing' }];

  for (const l of locales) {
    if (l.code === 'en') continue;
    for (const [key, message] of Object.entries(l.catalog)) {
      const source = en.catalog[key];
      if (source === undefined) {
        problems.push({ file: `locales/${l.code}`, problem: `key ${key} does not exist in en` });
        continue;
      }
      const a = messageArguments(source).join(',');
      const b = safeArgs(message);
      if (a !== b)
        problems.push({
          file: `locales/${l.code}`,
          problem: `${key}: arguments {${b}} differ from en {${a}}`,
        });
    }
  }

  for (const kind of KINDS) {
    const dir = join(GAME_DATA, 'data', kind.dir);
    for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')) : []) {
      const file = join(dir, f);
      const raw = readJson(file, problems);
      if (raw === undefined) continue;
      const parsed = kind.schema.safeParse(raw);
      if (!parsed.success) {
        problems.push({ file, problem: parsed.error.message });
        continue;
      }
      const id = (parsed.data as { id?: string }).id;
      if (id !== f.replace(/\.json$/, ''))
        problems.push({ file, problem: `id "${id}" must equal the file name` });
      for (const problem of kind.check?.(parsed.data as never) ?? []) problems.push({ file, problem });
      for (const key of textKeys(parsed.data)) {
        if (!(key in en.catalog))
          problems.push({ file, problem: `text key ${key} is missing from locales/en` });
      }
    }
  }
  problems.push(...referenceProblems());
  return problems;
}

function safeArgs(message: string): string {
  try {
    return messageArguments(message).join(',');
  } catch {
    return '(unparseable)';
  }
}
