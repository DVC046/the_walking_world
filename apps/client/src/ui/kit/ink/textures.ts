// The Shattered Ink textures (ADR 0026), by name: public/ink/<name>.webp, drawn by `pnpm ink` (tools/inkbrush).

/** The textures the sheets use and ink.ts preloads (ink.test.ts keeps the list, the files and the sheets in step). */
export const INK_TEXTURES = [
  'grain',
  'stroke',
  'stroke-point',
  'stroke-wide',
  'stroke-thin',
  'rule',
  'roots',
  'roots-corner',
  'ring',
  'ring-open',
  'shards-crystal',
  'shards-hollow',
  'shards-ember',
  'burst-gold',
  'splash',
  'wash-ink',
  'wash-stone',
] as const;

/** Their bytes together, at most (golden rule 11): they come after the first load, but a phone still fetches them. */
export const INK_BUDGET_BYTES = 170_000;
