import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, transformWithOxc } from 'vite';
import { assetsPlugin } from '../../tools/pipeline/src/vite.ts';

/** The website's paintings (docs/systems/site.md#the-paintings): fetched as the page asks, never kept offline, but for the title's two (TITLE_ART). */
const SITE_ART = /^art\/web\//;
/** The key art the game's title shows (src/rendering/title/layout.ts): its largest WebP, both cuts. */
const TITLE_ART = /^art\/web\/web_key_art(_portrait)?-/;
const largestOf = (files: string[], re: RegExp) => {
  const width = (f: string) => Number(/-(\d+)\./.exec(f)?.[1] ?? 0);
  const webp = files.filter((f) => re.test(f) && f.endsWith('.webp'));
  return webp.filter((f) =>
    webp.every((o) => o.includes('portrait') !== f.includes('portrait') || width(o) <= width(f)),
  );
};

/**
 * The head the website needs to be found and shared (docs/systems/site.md#search-and-sharing): its title and
 * description from the site's own copy (locales/en/site.json), Open Graph and X cards with the social card
 * (src/ui/site/art.json), and JSON-LD for a VideoGame. `SITE_URL` (the environment or .env, set at deploy) makes
 * the addresses absolute, as link previews want them.
 */
function headPlugin(root: string, siteUrl: string): Plugin {
  const attr = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  return {
    name: 'ww-head',
    transformIndexHtml(html) {
      const copy = JSON.parse(
        readFileSync(resolve(root, 'packages/game-data/locales/en/site.json'), 'utf8'),
      ) as Record<string, string>;
      const art = JSON.parse(readFileSync(resolve(import.meta.dirname, 'src/ui/site/art.json'), 'utf8')) as {
        social: string;
      };
      const base = siteUrl.replace(/\/$/, '');
      const name = 'The Walking World';
      const title = copy['site.meta.title'] ?? name;
      const description = copy['site.hero.pitch'] ?? '';
      const image = art.social ? `${base}/art/${art.social}` : '';
      const game = {
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        name,
        description,
        genre: ['Roguelite', 'Action', 'Survival'],
        gamePlatform: ['Web browser'],
        applicationCategory: 'Game',
        operatingSystem: 'Any',
        ...(base ? { url: `${base}/` } : {}),
        ...(image ? { image } : {}),
      };
      const tags = [
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="${name}" />`,
        `<meta property="og:title" content="${attr(title)}" />`,
        `<meta property="og:description" content="${attr(description)}" />`,
        ...(base
          ? [`<meta property="og:url" content="${base}/" />`, `<link rel="canonical" href="${base}/" />`]
          : []),
        ...(image
          ? [
              `<meta property="og:image" content="${image}" />`,
              `<meta property="og:image:width" content="1200" />`,
              `<meta property="og:image:height" content="630" />`,
              `<meta name="twitter:image" content="${image}" />`,
            ]
          : []),
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${attr(title)}" />`,
        `<meta name="twitter:description" content="${attr(description)}" />`,
        `<script type="application/ld+json">${JSON.stringify(game).replaceAll('<', '\\u003c')}</script>`,
      ];
      return html
        .replace(
          /<meta name="description" content="[^"]*" \/>/,
          `<meta name="description" content="${attr(description)}" />`,
        )
        .replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
    },
  };
}

/**
 * The service worker (card M5.D1, src/platform/sw.ts): once the build is written (the models copied in by
 * `ww-assets`'s writeBundle), /sw.js is the worker with the build's files and a hash of them before it. The
 * sourcemaps stay online only.
 */
function offlinePlugin(): Plugin {
  let outDir = '';
  return {
    name: 'ww-offline',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      // The game's own address, `/play/`, gets its copy of the page, so a static host serves it without a rewrite
      // rule (docs/systems/site.md#the-route).
      mkdirSync(join(outDir, 'play'), { recursive: true });
      copyFileSync(join(outDir, 'index.html'), join(outDir, 'play', 'index.html'));
      const all = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const title = new Set(largestOf(all, TITLE_ART));
      const files = all.filter((f) => title.has(f) || !SITE_ART.test(f)).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const source = resolve(import.meta.dirname, 'src', 'platform', 'sw.ts');
      const { code } = await transformWithOxc(readFileSync(source, 'utf8'), source, { lang: 'ts' });
      const head = [
        `const PRECACHE = ${JSON.stringify(files.map((f) => `/${f}`))};`,
        `const VERSION = '${hash.digest('hex').slice(0, 12)}';`,
      ].join('\n');
      // A classic worker: its one module marker goes.
      writeFileSync(join(outDir, 'sw.js'), `${head}\n${code.replace(/^export \{\s*\};?\s*$/m, '')}`);
    },
  };
}

/** The types a static host compresses. */
const PACKED: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
};

/**
 * `vite preview` gzips the build's scripts, styles and models as any static host does (card M5.D2): the first load is
 * measured on the bytes a phone would fetch (e2e `load`). Each file is packed once a version.
 */
function previewGzipPlugin(): Plugin {
  const packed = new Map<string, { at: number; body: Buffer }>();
  return {
    name: 'ww-preview-gzip',
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir);
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0] ?? '';
        const type = PACKED[extname(path)];
        const file = join(outDir, path);
        if (!type || !/\bgzip\b/.test(String(req.headers['accept-encoding'])) || !existsSync(file))
          return next();
        // Packed again when the file changes (e2e `offline` writes a new worker beside the running one).
        const at = statSync(file).mtimeMs;
        let body = packed.get(file)?.at === at ? packed.get(file)?.body : undefined;
        if (!body) {
          body = gzipSync(readFileSync(file));
          packed.set(file, { at, body });
        }
        res.writeHead(200, {
          'Content-Type': type,
          'Content-Encoding': 'gzip',
          'Content-Length': body.length,
          'Cache-Control': 'no-cache',
        });
        res.end(body);
      });
    },
  };
}

// Ports follow DEV_SLOT so parallel clones on one machine never collide (docs/project/collaboration.md).
export default defineConfig(({ command, mode }) => {
  const root = resolve(import.meta.dirname, '..', '..');
  const env = loadEnv(mode, root, '');
  // A .env that says NODE_ENV=development would make `vite build`
  // a development client from it (`import.meta.env.DEV`: the dev screens and the dev handle). A
  // build is a production build unless the shell asks: Vite applies .env's NODE_ENV only while this
  // marker is unset, and an empty one asks for nothing.
  // `--mode profile` (card M5.D2): React and three as a release ships them, with the dev handle and the dev panel the
  // perf specs drive (`import.meta.env.DEV`); never released (docs/systems/performance.md).
  const profile = command === 'build' && mode === 'profile';
  if (command === 'build') process.env.VITE_USER_NODE_ENV = profile ? 'development' : '';
  const slot = Number(env.DEV_SLOT ?? 0) || 0;
  const clientPort = Number(env.CLIENT_PORT) || 5530 + 10 * slot;
  const version = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'))
    .version as string;

  return {
    envDir: root,
    // The models: built by tools/pipeline, served at /models/ and copied into the build (docs/systems/assets.md).
    plugins: [
      react(),
      assetsPlugin({ root }),
      headPlugin(root, env.SITE_URL ?? ''),
      offlinePlugin(),
      previewGzipPlugin(),
    ],
    define: {
      __APP_VERSION__: JSON.stringify(version),
      ...(profile ? { 'process.env.NODE_ENV': '"production"' } : {}),
    },
    // React's production JSX for the profile build too (its runtime has no `jsxDEV`).
    ...(profile ? { oxc: { jsx: { runtime: 'automatic', development: false } } } : {}),
    server: {
      port: clientPort,
      strictPort: true,
    },
    preview: { port: clientPort + 1, strictPort: true },
    cacheDir: resolve(root, 'node_modules', '.vite', `client-s${slot}`),
    build: {
      target: 'es2023',
      sourcemap: true,
      // three.js is one lazy chunk behind the title (docs/adr/0007-webgpu-renderer-and-tsl.md).
      chunkSizeWarningLimit: 1500,
    },
  };
});
