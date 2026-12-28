// How each painting lives on the page and behind a loading screen (living-gl.ts): tuned by eye to what it shows.
import type { LivingLook } from './living-gl';

export const LOOKS = {
  hero: {
    embers: 0.55,
    ash: 0.3,
    motes: 0.35,
    mist: 0.3,
    fire: 0.8,
    glow: 1,
    hollow: 0.8,
    rays: 1,
    parallax: 1,
  },
  walk: { embers: 0.25, ash: 0.4, motes: 0.4, mist: 0.35, fire: 0.6, glow: 0.9, rays: 1 },
  fight: { embers: 0.8, ash: 0.35, motes: 0.3, fire: 1, glow: 1.1, hollow: 0.9 },
  explore: { embers: 0.2, ash: 0.3, motes: 0.5, mist: 0.45, fire: 0.9, glow: 0.9, hollow: 0.7, rays: 0.6 },
  grow: { embers: 0.45, motes: 0.55, fire: 1, glow: 1.1, rays: 0.3 },
  card: { embers: 0.45, ash: 0.2, motes: 0.45, fire: 0.8, glow: 1.1, hollow: 0.7, parallax: 0.5 },
  hollow: {
    embers: 0.5,
    ash: 0.45,
    mist: 0.4,
    fire: 0.8,
    glow: 0.6,
    hollow: 1.1,
    lightning: true,
    parallax: 0.6,
  },
  causeway: { embers: 0.35, ash: 0.45, mist: 0.3, fire: 0.8, glow: 0.9, hollow: 0.7, rays: 0.9 },
  ravine: { embers: 0.25, ash: 0.35, mist: 0.5, fire: 0.7, glow: 0.9, hollow: 1 },
  gate: { embers: 0.75, ash: 0.4, mist: 0.3, fire: 1, glow: 1, hollow: 1, lightning: true },
  memory: { motes: 0.7, mist: 0.45, fire: 0.6, glow: 1.1, rays: 1, parallax: 0.6 },
  archive: { embers: 0.15, motes: 0.7, fire: 0.9, glow: 1.2, parallax: 0.6 },
  finale: { embers: 0.3, ash: 0.2, motes: 0.5, mist: 0.35, fire: 0.7, glow: 1, rays: 1.1, parallax: 0.8 },
  loading: { embers: 0.45, ash: 0.35, motes: 0.4, mist: 0.35, fire: 0.8, glow: 1, hollow: 0.8, rays: 0.7 },
} as const satisfies Record<string, LivingLook>;
