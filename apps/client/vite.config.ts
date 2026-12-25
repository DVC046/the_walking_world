import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, transformWithOxc } from 'vite';
import { assetsPlugin } from '../../tools/pipeline/src/vite.ts';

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
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .filter((f) => !f.endsWith('.map') && f !== 'sw.js')
        .sort();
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
  // perf specs drive (`import.meta.env.DEV`); never released (docs/systems/client.md#frame-time).
  const profile = command === 'build' && mode === 'profile';
  if (command === 'build') process.env.VITE_USER_NODE_ENV = profile ? 'development' : '';
  const slot = Number(env.DEV_SLOT ?? 0) || 0;
  const clientPort = Number(env.CLIENT_PORT) || 5530 + 10 * slot;
  const version = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'))
    .version as string;

  return {
    envDir: root,
    // The models: built by tools/pipeline, served at /models/ and copied into the build (docs/systems/assets.md).
    plugins: [react(), assetsPlugin({ root }), offlinePlugin(), previewGzipPlugin()],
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
