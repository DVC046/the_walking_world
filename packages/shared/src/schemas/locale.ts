import { z } from 'zod';
import { TextKey } from './common';

/** BCP 47 language tags the game knows. `en` is the source language; `qps` is the pseudo-locale. */
export const LocaleCode = z
  .string()
  .regex(/^(qps|[a-z]{2,3}(-[A-Z]{2})?)$/, 'BCP 47 tag such as en, hu, pt-BR');
export type LocaleCode = z.infer<typeof LocaleCode>;

/**
 * One locale file: flat dotted keys → ICU-lite messages (`{name}`, `{count, plural, one {…} other {…}}`).
 * `en` is complete; other locales may be partial and fall back to `en` key by key.
 */
export const LocaleCatalog = z.record(TextKey, z.string());
export type LocaleCatalog = z.infer<typeof LocaleCatalog>;

/** `locales/<code>/meta.json`: how a locale presents itself and what it needs from the UI. */
export const LocaleMeta = z.object({
  $schema: z.string().optional(),
  code: LocaleCode,
  /** The language's own name, shown in the language picker. */
  nativeName: z.string().min(1),
  direction: z.enum(['ltr', 'rtl']).default('ltr'),
  /** Font stack family keys the locale needs beyond the default Latin set (e.g. `cjk`). */
  fonts: z.array(z.string()).default([]),
  /** Shown in the picker only when true (work-in-progress translations stay hidden). */
  released: z.boolean().default(false),
});
export type LocaleMeta = z.infer<typeof LocaleMeta>;
