// The scene's colours (docs/game/11-art-direction.md#palette): the same values as the interface tokens
// in ui/kit/tokens.css where they mean the same thing, as numbers for three. The material library
// (rendering/materials/looks.ts) builds one material per asset slot on these.

export const SCENE = {
  /** The colossus: warm stone, living tissue, root tendons, muted gold. */
  stone: 0x9a8670,
  stoneDark: 0x5e5044,
  tissue: 0x7a4a44,
  root: 0x5b4632,
  gold: 0xd8b56a,
  /** What grows on its back: moss, and the grass dried on it. */
  moss: 0x3f4f2a,
  mossDry: 0x5f6336,
  /** The Wayfarer: warm neutral cloth and leather. */
  cloth: 0xb8a58a,
  leather: 0x6b4e36,
  /** The Ashen Marches. */
  ash: 0x534a45,
  ashDark: 0x2c2624,
  road: 0x7d7468,
  ruin: 0x8c8274,
  /** Light the game drives: the colossus's energy and core, the Resonator, the Hollow, discoveries, warnings. */
  energy: 0x3cc9b8,
  core: 0x8ff7e8,
  resonator: 0x5aa8ff,
  hollow: 0xa46bff,
  discovery: 0x6fe6ff,
  ember: 0xff6a3d,
  /** The low sun of the dusk, and the dark of the ground it does not reach. */
  sun: 0xffd0a0,
  sky: 0xc9705a,
  ground: 0x1a1412,
  /** The cool light from the sky in the shade, and the dusk haze the fog fades into at the map's edge. */
  skyLight: 0x8a93b0,
  haze: 0x8b8781,
  /** The underside of the dusk's clouds. */
  cloudShade: 0x4f3a3a,
  /** Dust with the sun behind it (the title's painting). */
  sunDust: 0xb98a6c,
  /** The open marches (the Broken Causeway): an amber haze, a warmer, higher sun. */
  amberHaze: 0xab8b69,
  amberSun: 0xffd9b0,
  /** The Black Gate: a darker, redder sky and a lower, redder sun. */
  gateHaze: 0x80685a,
  gateSun: 0xffc0a0,
  /** The pale drifts: the sun white behind falling ash, and the air the colour of bone. */
  ashfallHaze: 0xb3aea6,
  ashfallSun: 0xfff3e2,
  /** The night over the dead wood: a blue dark, and the moon. */
  nightHaze: 0x46546c,
  nightMoon: 0xd0dcff,
  /** A clear dawn over the builders' courts: rose far off, gold where it falls. */
  dawnHaze: 0xc9a9a0,
  dawnSun: 0xffdf9e,
  /** The sky's light in the shade, cool against each sun, and what the ash gives back from below. */
  amberShade: 0xb5aca8,
  duskShade: 0xa0aab4,
  gateShade: 0xa69a9c,
  ashfallShade: 0xc0c4c8,
  nightShade: 0x8f9fbe,
  dawnShade: 0xbcb4b8,
  bounce: 0x75655a,
} as const;
