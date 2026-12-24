import { z } from 'zod';

/** Content ids are snake_case and never deleted (saves reference them): deprecate instead. */
export const ContentId = z.string().regex(/^[a-z][a-z0-9_]*$/, 'snake_case id');
export type ContentId = z.infer<typeof ContentId>;

/**
 * A key into the locale catalogs (`packages/game-data/locales/<lang>/*.json`): dotted, lowercase,
 * e.g. `trap.fire_vent.name`. Player-visible text is never written into content or code directly.
 */
export const TextKey = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/, 'dotted text key');
export type TextKey = z.infer<typeof TextKey>;

/** The production brief every asset spec and content entry carries (the Compendium is generated from it). */
export const Brief = z.object({
  /** What exists now, in one or two sentences. */
  now: z.string().min(1),
  /** How the production version should look and feel. */
  redesign: z.string().min(1),
  /** A 2D concept prompt for an image model. */
  imagePrompt: z.string().min(1).optional(),
  /** A 3D prompt for an AI 3D tool (Meshy, Tripo …): at most 2,000 characters. */
  modelPrompt: z.string().min(1).max(2000).optional(),
});
export type Brief = z.infer<typeof Brief>;
