import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { assetsPlugin } from '../../tools/pipeline/src/vite.ts';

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
    plugins: [react(), assetsPlugin({ root })],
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
