// Localization tooling (docs/systems/i18n.md#tooling): the report (unused keys, missing keys per
// locale, translations much longer than the source) and the translator export (XLIFF 1.2 or CSV with
// context notes). Pure functions over catalogs; `i18n-cli.ts` does the I/O.
import { messageArguments } from '@ww/i18n';

/** Translations longer than this × the source risk clipping (layouts are proven at +40%). */
export const LENGTH_RATIO = 1.4;

const KEY = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;

/** Keys a source file names: quoted literals, and template prefixes (`ui.sheet.${view}` → `ui.sheet.`). */
export function keysInSource(text: string): { keys: Set<string>; prefixes: Set<string> } {
  const keys = new Set<string>();
  const prefixes = new Set<string>();
  for (const m of text.matchAll(/['"`]([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)['"`]/g)) {
    if (KEY.test(m[1] as string)) keys.add(m[1] as string);
  }
  for (const m of text.matchAll(/`([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*\.)\$\{/g)) prefixes.add(m[1] as string);
  return { keys, prefixes };
}

export interface Usage {
  keys: Set<string>;
  prefixes: Set<string>;
  /** The first file that names each key (for the translators' context). */
  where: Map<string, string>;
  /** The first file that names each template prefix. */
  prefixWhere: Map<string, string>;
}

export function collectUsage(sources: { file: string; text: string }[]): Usage {
  const usage: Usage = { keys: new Set(), prefixes: new Set(), where: new Map(), prefixWhere: new Map() };
  for (const { file, text } of sources) {
    const found = keysInSource(text);
    for (const k of found.keys) {
      usage.keys.add(k);
      if (!usage.where.has(k)) usage.where.set(k, file);
    }
    for (const p of found.prefixes) {
      usage.prefixes.add(p);
      if (!usage.prefixWhere.has(p)) usage.prefixWhere.set(p, file);
    }
  }
  return usage;
}

export const isUsed = (key: string, usage: Usage) =>
  usage.keys.has(key) || [...usage.prefixes].some((p) => key.startsWith(p));

/** Where a key is used: the first file naming it, else the first naming its longest prefix. */
export function usedIn(key: string, usage: Usage): string | undefined {
  const named = usage.where.get(key);
  if (named) return named;
  const prefix = [...usage.prefixes].filter((p) => key.startsWith(p)).sort((a, b) => b.length - a.length)[0];
  return prefix === undefined ? undefined : usage.prefixWhere.get(prefix);
}

export interface LocaleReport {
  code: string;
  missing: string[];
  long: { key: string; ratio: number }[];
}

export interface Report {
  keys: number;
  unused: string[];
  locales: LocaleReport[];
}

export function report(
  source: Record<string, string>,
  locales: { code: string; catalog: Record<string, string> }[],
  usage: Usage,
): Report {
  const keys = Object.keys(source).sort();
  return {
    keys: keys.length,
    unused: keys.filter((k) => !isUsed(k, usage)),
    locales: locales.map(({ code, catalog }) => ({
      code,
      missing: keys.filter((k) => !(k in catalog)),
      long: keys
        .filter((k) => k in catalog && (source[k] as string).length >= 8)
        .map((k) => ({ key: k, ratio: (catalog[k] as string).length / (source[k] as string).length }))
        .filter((r) => r.ratio > LENGTH_RATIO)
        .sort((a, b) => b.ratio - a.ratio),
    })),
  };
}

/** The report's one line, and how many findings it counts (unused, missing and long). */
export function summary(r: Report): { line: string; findings: number } {
  const parts = [`${r.keys} keys`, `${r.unused.length} unused`];
  let findings = r.unused.length;
  for (const l of r.locales) {
    parts.push(`${l.code}: ${l.missing.length} missing, ${l.long.length} long`);
    findings += l.missing.length + l.long.length;
  }
  return { line: `i18n: ${parts.join(' · ')}${r.locales.length ? '' : ' · no translations yet'}`, findings };
}

export interface ExportUnit {
  key: string;
  file: string;
  source: string;
  target: string | undefined;
  /** Where the key is used, for context. */
  where: string | undefined;
  /** The screens it shows on, with their screenshots (the pseudo-locale e2e's context). */
  screens?: readonly { screen: string; screenshot: string }[];
}

function note(u: ExportUnit): string {
  const args = messageArguments(u.source);
  return [
    `Key ${u.key} (${u.file}).`,
    args.length ? `Keep the arguments ${args.map((a) => `{${a}}`).join(', ')} as they are.` : '',
    `At most ${Math.ceil(u.source.length * LENGTH_RATIO)} characters.`,
    u.where ? `Used in ${u.where}.` : '',
    u.screens?.length
      ? `Seen on ${u.screens.map((s) => `${s.screen} (screens/${s.screenshot.split('/').pop()})`).join(', ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const xml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** XLIFF 1.2: one <file> per source file, a unit per key, untranslated units marked. */
export function toXliff(code: string, units: ExportUnit[]): string {
  const byFile = new Map<string, ExportUnit[]>();
  for (const u of units) byFile.set(u.file, [...(byFile.get(u.file) ?? []), u]);
  const files = [...byFile].map(([file, list]) =>
    [
      `  <file original="${xml(file)}" source-language="en" target-language="${xml(code)}" datatype="plaintext">`,
      '    <body>',
      ...list.map((u) =>
        [
          `      <trans-unit id="${xml(u.key)}" maxwidth="${Math.ceil(u.source.length * LENGTH_RATIO)}" size-unit="char">`,
          `        <source>${xml(u.source)}</source>`,
          u.target === undefined
            ? '        <target state="needs-translation"></target>'
            : `        <target state="translated">${xml(u.target)}</target>`,
          `        <note>${xml(note(u))}</note>`,
          '      </trans-unit>',
        ].join('\n'),
      ),
      '    </body>',
      '  </file>',
    ].join('\n'),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">',
    ...files,
    '</xliff>',
    '',
  ].join('\n');
}

const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** CSV for spreadsheets: key, file, source, target, notes. */
export function toCsv(units: ExportUnit[]): string {
  const rows = [['key', 'file', 'source', 'target', 'notes']];
  for (const u of units) rows.push([u.key, u.file, u.source, u.target ?? '', note(u)]);
  return `${rows.map((r) => r.map(csvCell).join(',')).join('\n')}\n`;
}

/** One screen's context from the pseudo-locale e2e (.build/i18n/context/<screen>.json). */
export interface ScreenContext {
  screen: string;
  screenshot: string;
  keys: readonly string[];
}

/** Each key's screens, in the order the screens are given. */
export function screensByKey(
  contexts: readonly ScreenContext[],
): Map<string, { screen: string; screenshot: string }[]> {
  const out = new Map<string, { screen: string; screenshot: string }[]>();
  for (const c of contexts)
    for (const key of c.keys)
      out.set(key, [...(out.get(key) ?? []), { screen: c.screen, screenshot: c.screenshot }]);
  return out;
}

/** The string freeze (docs/systems/i18n.md#the-string-freeze): the source text taken at the freeze. */
export type Freeze = Readonly<Record<string, string>>;

/** What changed in the source since the freeze: keys added, changed (their text) and removed. */
export function freezeDiff(frozen: Freeze, catalog: Readonly<Record<string, string>>) {
  const added = Object.keys(catalog)
    .filter((k) => !(k in frozen))
    .sort();
  const removed = Object.keys(frozen)
    .filter((k) => !(k in catalog))
    .sort();
  const changed = Object.keys(frozen)
    .filter((k) => k in catalog && catalog[k] !== frozen[k])
    .sort();
  return { added, changed, removed };
}
