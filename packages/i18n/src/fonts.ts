// The font plan per script (docs/systems/i18n.md#fonts): Latin ships with the game; every other
// script's families load only when a locale that needs them is chosen (CJK files are megabytes).
// A locale's `meta.json` names the stacks it needs beyond Latin in `fonts`.

export interface FontStack {
  /** Titles, the HUD's inscriptions. */
  display: string[];
  /** Body text, buttons, dialogue. */
  body: string[];
  /** Shipped in the first download (only Latin). */
  bundled: boolean;
}

export const FONT_STACKS = {
  /** Cinzel and Nunito Sans, Latin + Latin Extended subsets (Western, Central, Eastern European, Turkish, Vietnamese). */
  latin: { display: ['Cinzel'], body: ['Nunito Sans'], bundled: true },
  /** Cinzel has no Cyrillic or Greek: Cormorant's carved capitals keep the inscription feel. */
  cyrillic: { display: ['Cormorant SC'], body: ['Nunito Sans'], bundled: false },
  greek: { display: ['Cormorant SC'], body: ['Nunito Sans'], bundled: false },
  cjk_ja: { display: ['Noto Serif JP'], body: ['Noto Sans JP'], bundled: false },
  cjk_zh_hans: { display: ['Noto Serif SC'], body: ['Noto Sans SC'], bundled: false },
  cjk_zh_hant: { display: ['Noto Serif TC'], body: ['Noto Sans TC'], bundled: false },
  cjk_ko: { display: ['Noto Serif KR'], body: ['Noto Sans KR'], bundled: false },
  arabic: { display: ['Noto Naskh Arabic'], body: ['Noto Sans Arabic'], bundled: false },
  hebrew: { display: ['Noto Serif Hebrew'], body: ['Noto Sans Hebrew'], bundled: false },
  thai: { display: ['Noto Serif Thai'], body: ['Noto Sans Thai'], bundled: false },
  devanagari: { display: ['Noto Serif Devanagari'], body: ['Noto Sans Devanagari'], bundled: false },
} as const satisfies Record<string, FontStack>;

export type FontStackKey = keyof typeof FONT_STACKS;

export function isFontStack(key: string): key is FontStackKey {
  return Object.hasOwn(FONT_STACKS, key);
}

const GENERIC = { display: 'serif', body: 'sans-serif' } as const;

/**
 * The CSS font-family for a role, given the stacks a locale needs: its own families first, Latin
 * after them (names, numbers, mixed text), then the generic family.
 */
export function fontFamily(stacks: readonly string[], role: 'display' | 'body'): string {
  const families = [...stacks.filter(isFontStack), 'latin' as const].flatMap((k) => FONT_STACKS[k][role]);
  return [...new Set(families)]
    .map((f) => (f.includes(' ') ? `"${f}"` : f))
    .concat(GENERIC[role])
    .join(', ');
}
