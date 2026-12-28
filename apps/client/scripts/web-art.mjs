// The website's and the loading screens' paintings (docs/game/compendium/website.md,
// docs/systems/site.md#the-paintings). `pnpm -F @ww/client web-art` cuts the masters
// (`apps/client/brand/web/<id>.jpg`) into the sizes the page serves, named by the hash of the master and
// its recipe so a deploy caches them for good:
//   - the website's: `public/art/web/<id>-<width>.<hash>.{avif,webp}`, fetched as the page asks
//     (never kept offline);
//   - the loading screens': `public/art/load/<id>-<width>.<hash>.webp`, one WebP each, kept offline with
//     the game (a run opens behind them without a network);
// and writes the manifest the client reads (`src/ui/site/art.json`: each painting's size, widths, hash
// and a blurred placeholder) and the social card (1200×630, cut from the key art with the icon).
// `--import <dir>` first copies `<dir>/<id>.jpg|png` to the masters (Smart Assets' output folder);
// `--prefix tww_` reads `<dir>/tww_<id>.jpg` (the names they were made under there).
// The outputs are committed (Git LFS); run it again after a painting changes.
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const client = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = join(client, 'brand/web');
const OUT = join(client, 'public/art');
const MANIFEST = join(client, 'src/ui/site/art.json');
/** Bumped when the encoding changes, so every name changes with it. */
const RECIPE_VERSION = 1;

// Widths by use: full-bleed backdrops, panels (half a desktop, a phone's width), cards, loading screens.
const FULL = [960, 1600];
const PANEL = [640, 1280];
const CARD = [420, 840];
const LOAD = [1600];

/** Each painting: where it is served (`web` or `load`) and its widths (never wider than the master). */
const PAINTINGS = {
  web_key_art: { group: 'web', widths: FULL },
  web_key_art_portrait: { group: 'web', widths: [640, 1080] },
  web_loop_walk: { group: 'web', widths: PANEL },
  web_loop_fight: { group: 'web', widths: PANEL },
  web_loop_explore: { group: 'web', widths: PANEL },
  web_loop_grow: { group: 'web', widths: PANEL },
  web_power_dash: { group: 'web', widths: CARD },
  web_power_arc_burst: { group: 'web', widths: CARD },
  web_power_mark: { group: 'web', widths: CARD },
  web_power_groundbreaker: { group: 'web', widths: CARD },
  web_power_sweep: { group: 'web', widths: CARD },
  web_power_pulse: { group: 'web', widths: CARD },
  web_hollow: { group: 'web', widths: FULL },
  web_map_causeway: { group: 'web', widths: PANEL },
  web_map_ravine: { group: 'web', widths: PANEL },
  web_map_black_gate: { group: 'web', widths: PANEL },
  web_memory: { group: 'web', widths: FULL },
  web_archive: { group: 'web', widths: FULL },
  web_finale: { group: 'web', widths: FULL },
  load_causeway: { group: 'load', widths: LOAD },
  load_ravine: { group: 'load', widths: LOAD },
  load_black_gate: { group: 'load', widths: LOAD },
  load_shrine: { group: 'load', widths: LOAD },
  load_rest: { group: 'load', widths: LOAD },
};

const FORMATS = {
  avif: (s) => s.avif({ quality: 52, effort: 4 }),
  webp: (s) => s.webp({ quality: 76, effort: 5, smartSubsample: true }),
};

function importFrom(dir, prefix) {
  mkdirSync(BRAND, { recursive: true });
  for (const id of Object.keys(PAINTINGS)) {
    const file = ['jpg', 'jpeg', 'png'].map((e) => join(dir, `${prefix}${id}.${e}`)).find(existsSync);
    if (!file) {
      console.log(`  ${id.padEnd(30)} not in ${dir}`);
      continue;
    }
    copyFileSync(file, join(BRAND, `${id}.jpg`));
    console.log(`  ${id.padEnd(30)} ← ${file}`);
  }
}

async function cutPainting(id, spec) {
  const file = join(BRAND, `${id}.jpg`);
  const master = readFileSync(file);
  const hash = createHash('sha256')
    .update(master)
    .update(JSON.stringify({ ...spec, RECIPE_VERSION }))
    .digest('hex')
    .slice(0, 10);
  const { width: w, height: h } = await sharp(master).metadata();
  const dir = join(OUT, spec.group);
  mkdirSync(dir, { recursive: true });
  const widths = [...new Set(spec.widths.map((x) => Math.min(x, w)))];
  const formats = spec.group === 'load' ? ['webp'] : ['avif', 'webp'];
  const names = new Set(widths.flatMap((x) => formats.map((ext) => `${id}-${x}.${hash}.${ext}`)));
  for (const f of readdirSync(dir).filter((n) => n.startsWith(`${id}-`) && !names.has(n)))
    rmSync(join(dir, f));
  let bytes = 0;
  for (const width of widths)
    for (const ext of formats) {
      const to = join(dir, `${id}-${width}.${hash}.${ext}`);
      if (!existsSync(to)) await FORMATS[ext](sharp(master).resize({ width, kernel: 'lanczos3' })).toFile(to);
      bytes += readFileSync(to).length;
    }
  const blur = await sharp(master).resize({ width: 24 }).blur(0.6).webp({ quality: 40 }).toBuffer();
  return {
    entry: {
      group: spec.group,
      w,
      h,
      hash,
      widths,
      formats,
      blur: `data:image/webp;base64,${blur.toString('base64')}`,
    },
    bytes,
  };
}

/** The social card: the key art at 1200×630, the icon over its calm left. */
async function socialCard() {
  const master = join(BRAND, 'web_key_art.jpg');
  const icon = join(client, 'public/icons/icon-512.png');
  const hash = createHash('sha256')
    .update(readFileSync(master))
    .update(readFileSync(icon))
    .update(String(RECIPE_VERSION))
    .digest('hex')
    .slice(0, 10);
  const dir = join(OUT, 'web');
  const name = `social-card.${hash}.jpg`;
  for (const f of readdirSync(dir).filter((n) => n.startsWith('social-card.') && n !== name))
    rmSync(join(dir, f));
  const mark = await sharp(icon).resize({ width: 220 }).toBuffer();
  await sharp(master)
    .resize(1200, 630, { fit: 'cover', position: 'right' })
    .composite([{ input: mark, left: 90, top: 205 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(join(dir, name));
  return `web/${name}`;
}

const at = process.argv.indexOf('--import');
const named = process.argv.indexOf('--prefix');
if (at >= 0) importFrom(process.argv[at + 1] ?? '.', named >= 0 ? (process.argv[named + 1] ?? '') : '');
mkdirSync(OUT, { recursive: true });
const manifest = { images: {}, social: '' };
const totals = { web: 0, load: 0 };
for (const [id, spec] of Object.entries(PAINTINGS)) {
  if (!existsSync(join(BRAND, `${id}.jpg`))) {
    console.log(`  ${id.padEnd(30)} missing (brand/web/${id}.jpg)`);
    continue;
  }
  const { entry, bytes } = await cutPainting(id, spec);
  manifest.images[id] = entry;
  totals[spec.group] += bytes;
  console.log(
    `  ${id.padEnd(30)} ${entry.w}×${entry.h} → ${entry.widths.join(', ')} (${Math.round(bytes / 1000)} kB)`,
  );
}
if (manifest.images.web_key_art) manifest.social = await socialCard();
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `art.json: ${Object.keys(manifest.images).length} paintings; web ${Math.round(totals.web / 1000)} kB, loading ${Math.round(totals.load / 1000)} kB`,
);
