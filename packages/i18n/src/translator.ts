import { formatMessage, type MessageParams } from './format';

export type Catalog = Readonly<Record<string, string>>;

export interface Translator {
  readonly locale: string;
  /** The message for `key`, falling back to the source locale, then to the key itself. */
  t(key: string, params?: MessageParams): string;
  has(key: string): boolean;
}

export interface TranslatorOptions {
  locale: string;
  /** The locale's catalog (may be partial). */
  catalog: Catalog;
  /** The source catalog (`en`), complete. */
  fallback: Catalog;
  /** Called once per missing key (development builds log it). */
  onMissing?: (key: string, locale: string) => void;
  /**
   * Called for every key translated (development builds record them: the translator kit's context,
   * which keys each screen shows; docs/systems/i18n.md#the-translator-kit).
   */
  onUse?: (key: string) => void;
}

export function createTranslator(options: TranslatorOptions): Translator {
  const { locale, catalog, fallback, onMissing, onUse } = options;
  const reported = new Set<string>();
  return {
    locale,
    has: (key) => key in catalog || key in fallback,
    t(key, params) {
      onUse?.(key);
      const message = catalog[key] ?? fallback[key];
      if (message === undefined) {
        if (onMissing && !reported.has(key)) {
          reported.add(key);
          onMissing(key, locale);
        }
        return key;
      }
      return formatMessage(message, params, locale);
    },
  };
}

// The pseudo-locale `qps`: accented, ~40% longer, bracketed. It shows untranslated strings (they
// stay plain), clipped layouts (the brackets go missing) and fonts without the accents.
const ACCENTS: Record<string, string> = {
  a: 'á',
  e: 'ë',
  i: 'î',
  o: 'ő',
  u: 'ű',
  c: 'ç',
  n: 'ñ',
  s: 'š',
  y: 'ý',
  z: 'ž',
  A: 'Å',
  E: 'É',
  I: 'Ï',
  O: 'Ö',
  U: 'Ü',
  C: 'Ç',
  N: 'Ñ',
  S: 'Š',
  Y: 'Ý',
  Z: 'Ž',
};

export function pseudoLocalize(message: string): string {
  let out = '';
  let depth = 0;
  let letters = 0;
  for (const ch of message) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (depth === 0 && ch !== '}') {
      out += ACCENTS[ch] ?? ch;
      if (/[A-Za-z]/.test(ch)) letters++;
    } else out += ch;
  }
  return `⟦${out}${'~'.repeat(Math.ceil(letters * 0.4))}⟧`;
}

export function pseudoCatalog(source: Catalog): Catalog {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(source)) out[key] = pseudoLocalize(message);
  return out;
}
