// The manifest the client loads models by (docs/systems/assets.md#the-manifest): one entry per asset
// id with its hashed file and its contract. Pure and browser-safe: the client may import it
// (`@ww/pipeline/manifest`). Ported from underkeep's pipeline.
import type { AssetCategory, MaterialSlot, MotionKind } from '@ww/shared/rules/assets';

type Vec3 = [number, number, number];

/** Where the client finds the models: Vite serves `.build/assets` here and copies it into the build. */
export const MODELS_URL = '/models/';
export const MANIFEST_FILE = 'manifest.json';
/** 2: sockets carry their direction, node and room; attachments say what they go `on` (M0.B3). */
export const MANIFEST_VERSION = 2;

/** A socket: an empty node of the glb by its name, turned from +Y to `dir` (docs/systems/assets.md#sockets-and-attachments). */
export interface ManifestSocket {
  /** Its point at rest, in the asset's space. */
  at: Vec3;
  /** Where an attachment's +Y points, of unit length. */
  dir: Vec3;
  /** The node it moves with (absent: the body). */
  node?: string;
  /** The largest attachment it takes, [width, height along `dir`, depth] (absent: none). */
  room?: Vec3;
}

export interface ManifestEntry {
  /** `<id>.<hash>.glb`: a new file whenever the bytes change, so it can be cached for ever. */
  file: string;
  /** The first 10 hex digits of the glb's SHA-256. */
  hash: string;
  bytes: number;
  category: AssetCategory;
  /** [width, height, depth] in metres: the contract's footprint (docs/systems/assets.md#the-spec). */
  size: Vec3;
  slots: MaterialSlot[];
  nodes: Record<string, Vec3>;
  sockets: Record<string, ManifestSocket>;
  /** The sockets of another model it goes on (an attachment, a weapon). */
  on?: string[];
  /** The clips' names: the glb's animations of the same names (0 to 1 s, stretched by the client). */
  clips: string[];
  /** Node → its motion: the glb's looping animation `motion/<node>`. */
  motion: Record<string, { kind: MotionKind; period: number }>;
  /** How many looks: the glb's scenes, the first `<id>`, then `<id>#1`, `<id>#2`… */
  variants: number;
  /** The first variant's. */
  triangles: number;
  /**
   * An imported rework's (ADR 0027): its texture's size in px. Every slot's material carries the texture
   * (WebP) and the glb is meshopt-compressed (EXT_meshopt_compression). Absent: a model from code.
   */
  texture?: number;
}

export interface AssetManifest {
  version: typeof MANIFEST_VERSION;
  /** By id, sorted. */
  assets: Record<string, ManifestEntry>;
}

/** Checks the shape of a fetched manifest; throws a sentence when it is not one. */
export function parseManifest(json: unknown): AssetManifest {
  const m = json as Partial<AssetManifest> | null;
  if (
    !m ||
    typeof m !== 'object' ||
    m.version !== MANIFEST_VERSION ||
    typeof m.assets !== 'object' ||
    !m.assets
  )
    throw new Error(`not an asset manifest of version ${MANIFEST_VERSION}`);
  for (const [id, entry] of Object.entries(m.assets)) {
    if (typeof entry?.file !== 'string' || !entry.file.startsWith(`${id}.`))
      throw new Error(`the manifest's entry '${id}' names no file of its own`);
    if (!Number.isInteger(entry.variants) || entry.variants < 1)
      throw new Error(`the manifest's entry '${id}' has no count of variants`);
  }
  return m as AssetManifest;
}

/** The URL of an asset's glb; an id the manifest does not know is an error, never a silent miss. */
export function modelUrl(manifest: AssetManifest, id: string, base = MODELS_URL): string {
  const entry = manifest.assets[id];
  if (!entry) throw new Error(`no asset '${id}' in the manifest`);
  return `${base}${entry.file}`;
}

/** The manifest's URL; fetch it with `cache: 'no-cache'` (the glbs it names are cached for ever). */
export const manifestUrl = (base = MODELS_URL): string => `${base}${MANIFEST_FILE}`;
