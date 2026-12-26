// `pnpm ink` (ADR 0026; docs/systems/client.md#shattered-ink): draws the Shattered Ink textures with the seeded brush
// (brush.js, in a page of the e2e's Chromium) and writes them as small WebP to apps/client/public/ink/. The washes take
// their colours from tokens.css (`--ww-ink-wash-*`), so a colour still has one home. Commit the files with the recipe.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, 'apps/client/public/ink');
const { chromium } = createRequire(join(ROOT, 'e2e/package.json'))('@playwright/test');

const tokens = readFileSync(join(ROOT, 'apps/client/src/ui/kit/tokens.css'), 'utf8');
const token = (name) => {
  const m = tokens.match(new RegExp(`--ww-ink-wash-${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`tokens.css has no --ww-ink-wash-${name}`);
  return m[1];
};
const colours = {
  inkTop: token('ink-top'),
  inkBottom: token('ink-bottom'),
  stoneTop: token('stone-top'),
  stoneBottom: token('stone-bottom'),
};

// The installed Chrome where there is one (as the e2e runs locally), else Playwright's Chromium.
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body></body></html>');
await page.addScriptTag({ content: readFileSync(join(HERE, 'brush.js'), 'utf8') });
const out = await page.evaluate((k) => window.makeInk(k), colours);
await browser.close();

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.webp')) rmSync(join(OUT, f));
let total = 0;
const lines = [];
for (const [name, url] of Object.entries(out)) {
  if (!url.startsWith('data:image/webp')) throw new Error(`${name}: this browser does not encode WebP`);
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(join(OUT, `${name}.webp`), bytes);
  total += bytes.length;
  lines.push(`${name} ${(bytes.length / 1000).toFixed(1)} kB`);
}
console.log(
  `ink: ${lines.length} textures, ${(total / 1000).toFixed(1)} kB → apps/client/public/ink (${lines.join(', ')})`,
);
