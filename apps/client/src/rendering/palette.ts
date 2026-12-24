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
  /** The Wayfarer: warm neutral cloth and leather. */
  cloth: 0xb8a58a,
  leather: 0x6b4e36,
  /** The Ashen Marches. */
  ash: 0x4a4340,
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
  sun: 0xffb27a,
  sky: 0xc9705a,
  ground: 0x1a1412,
  /** The cool light from the sky in the shade, and the dusk haze the fog fades into at the map's edge. */
  skyLight: 0x8a93b0,
  haze: 0x5b4643,
  /** The open marches (the Broken Causeway): an amber haze, a warmer, higher sun. */
  amberHaze: 0x7a5238,
  amberSun: 0xffc488,
  /** The Black Gate: a darker, redder sky and a lower, redder sun. */
  gateHaze: 0x3d1f1c,
  gateSun: 0xff7448,
} as const;
