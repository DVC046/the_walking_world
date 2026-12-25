import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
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

// Ports follow DEV_SLOT so parallel clones on one machine never collide (docs/project/collaboration.md).
export default defineConfig(({ command, mode }) => {
  const root = resolve(import.meta.dirname, '..', '..');
  const env = loadEnv(mode, root, '');
  // A .env that says NODE_ENV=development would make `vite build`
  // a development client from it (`import.meta.env.DEV`: the dev screens and the dev handle). A
  // build is a production build unless the shell asks: Vite applies .env's NODE_ENV only while this
  // marker is unset, and an empty one asks for nothing.
  if (command === 'build') process.env.VITE_USER_NODE_ENV = '';
  const slot = Number(env.DEV_SLOT ?? 0) || 0;
  const clientPort = Number(env.CLIENT_PORT) || 5530 + 10 * slot;
  const version = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'))
    .version as string;

  return {
    envDir: root,
    // The models: built by tools/pipeline, served at /models/ and copied into the build (docs/systems/assets.md).
    plugins: [react(), assetsPlugin({ root }), offlinePlugin()],
    define: { __APP_VERSION__: JSON.stringify(version) },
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
