// ICU-lite message formatting: `{name}` arguments and `{count, plural, one {# shard} other {# shards}}`
// (with `=0`/`=1` exact cases and `#` for the number). Enough for game text; no dates or selects yet.
// Plural categories come from Intl.PluralRules, so every language's plural forms work.

export type MessageParams = Record<string, string | number>;

type Part = string | { arg: string } | { plural: string; cases: Record<string, Part[]> };

const parsed = new Map<string, Part[]>();

function parse(message: string): Part[] {
  const cached = parsed.get(message);
  if (cached) return cached;
  const [parts, end] = parseUntil(message, 0, false);
  if (end !== message.length) throw new SyntaxError(`Unbalanced braces in message: ${message}`);
  parsed.set(message, parts);
  return parts;
}

function parseUntil(src: string, start: number, nested: boolean): [Part[], number] {
  const parts: Part[] = [];
  let text = '';
  let i = start;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '}' && nested) break;
    if (ch === "'" && src[i + 1] === "'") {
      text += "'";
      i += 2;
      continue;
    }
    if (ch === '{') {
      if (text) parts.push(text);
      text = '';
      const close = findClose(src, i);
      const inner = src.slice(i + 1, close);
      const comma = inner.indexOf(',');
      if (comma < 0) {
        parts.push({ arg: inner.trim() });
      } else {
        const name = inner.slice(0, comma).trim();
        const rest = inner.slice(comma + 1);
        const kindEnd = rest.indexOf(',');
        const kind = rest.slice(0, kindEnd).trim();
        if (kind !== 'plural') throw new SyntaxError(`Unsupported argument type "${kind}" in: ${src}`);
        parts.push({ plural: name, cases: parseCases(src, i + 1 + comma + 1 + kindEnd + 1, close) });
      }
      i = close + 1;
      continue;
    }
    text += ch;
    i++;
  }
  if (text) parts.push(text);
  return [parts, i];
}

function findClose(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new SyntaxError(`Unclosed brace in message: ${src}`);
}

function parseCases(src: string, from: number, to: number): Record<string, Part[]> {
  const cases: Record<string, Part[]> = {};
  let i = from;
  while (i < to) {
    while (i < to && /\s/.test(src[i] as string)) i++;
    if (i >= to) break;
    let key = '';
    while (i < to && src[i] !== '{' && !/\s/.test(src[i] as string)) key += src[i++];
    while (i < to && /\s/.test(src[i] as string)) i++;
    if (src[i] !== '{') throw new SyntaxError(`Expected "{" after plural case "${key}" in: ${src}`);
    const [parts, end] = parseUntil(src, i + 1, true);
    cases[key] = parts;
    i = end + 1;
  }
  if (!cases.other) throw new SyntaxError(`A plural needs an "other" case: ${src}`);
  return cases;
}

const pluralRules = new Map<string, Intl.PluralRules>();

function category(locale: string, n: number): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale === 'qps' ? 'en' : locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(n);
}

function render(parts: Part[], params: MessageParams, locale: string, hash?: string): string {
  let out = '';
  for (const part of parts) {
    if (typeof part === 'string') {
      out += hash === undefined ? part : part.replaceAll('#', hash);
    } else if ('arg' in part) {
      const value = params[part.arg];
      out += value === undefined ? `{${part.arg}}` : String(value);
    } else {
      const n = Number(params[part.plural] ?? 0);
      const chosen = part.cases[`=${n}`] ?? part.cases[category(locale, n)] ?? part.cases.other ?? [];
      out += render(
        chosen,
        params,
        locale,
        new Intl.NumberFormat(locale === 'qps' ? 'en' : locale).format(n),
      );
    }
  }
  return out;
}

export function formatMessage(message: string, params: MessageParams = {}, locale = 'en'): string {
  return render(parse(message), params, locale);
}

/** The argument names a message uses (a translation must use the same set). */
export function messageArguments(message: string): string[] {
  const names = new Set<string>();
  const walk = (parts: Part[]): void => {
    for (const part of parts) {
      if (typeof part === 'string') continue;
      if ('arg' in part) names.add(part.arg);
      else {
        names.add(part.plural);
        for (const c of Object.values(part.cases)) walk(c);
      }
    }
  };
  walk(parse(message));
  return [...names].sort();
}
