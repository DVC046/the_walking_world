// The client's Vite plugin (docs/systems/assets.md#in-the-client): in development it builds the assets
// at start and again when a spec or the kit changes, serves `.build/assets` at /models/ and tells the
// page (`ww:assets`); `vite build` builds them first and copies them into the build's /models/.
// vite.config.ts bundles this file, so it imports only Node and the pure manifest module; the pipeline
// itself runs in a child process under tsx. Ported from underkeep's pipeline.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { MANIFEST_FILE, MODELS_URL } from './manifest.ts';

type Next = (error?: unknown) => void;

const TYPES: Record<string, string> = {
  glb: 'model/gltf-binary',
  json: 'application/json',
};

/** Serves the built models: hashed glbs for ever, the manifest never from a cache. */
export function serveModels(dir: string) {
  return (req: IncomingMessage, res: ServerResponse, next: Next) => {
    const url = (req.url ?? '').split('?')[0] as string;
    if (!url.startsWith(MODELS_URL)) return next();
    const name = decodeURIComponent(url.slice(MODELS_URL.length));
    const file = join(dir, name);
    // Only plain names: no folders, no way out of the directory.
    if (!/^[a-z0-9_]+(\.[a-z0-9]+)*\.(glb|json)$/.test(name) || !existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader('Content-Type', TYPES[name.slice(name.lastIndexOf('.') + 1)] as string);
    res.setHeader(
      'Cache-Control',
      name === MANIFEST_FILE ? 'no-cache' : 'public, max-age=31536000, immutable',
    );
    res.end(readFileSync(file));
  };
}

/** What of Vite's API the plugin uses (Vite's own types would make the pipeline depend on Vite). */
interface DevServer {
  middlewares: { use(fn: ReturnType<typeof serveModels>): void };
  watcher: {
    add(paths: string[]): void;
    on(event: string, fn: (file: string) => void): DevServer['watcher'];
  };
  ws: { send(payload: { type: 'custom'; event: string }): void };
  config: { logger: { info(msg: string, o?: object): void; error(msg: string, o?: object): void } };
}
interface ResolvedConfig {
  command: 'build' | 'serve';
  root: string;
  build: { outDir: string };
}

export function assetsPlugin({ root }: { root: string }) {
  const out = join(root, '.build', 'assets');
  const pipeline = join(root, 'tools', 'pipeline');
  const command = () => [
    createRequire(join(pipeline, 'package.json')).resolve('tsx/cli'),
    join(pipeline, 'src', 'cli.ts'),
    'assets',
  ];
  let config: ResolvedConfig | null = null;

  return {
    name: 'ww-assets',
    configResolved(resolved: ResolvedConfig) {
      config = resolved;
    },
    buildStart(this: { error(message: string): never }) {
      if (config?.command !== 'build') return;
      const run = spawnSync(process.execPath, command(), { cwd: root, stdio: 'inherit' });
      if (run.status !== 0) this.error('the assets did not build (pnpm assets)');
    },
    writeBundle() {
      if (config?.command !== 'build') return;
      cpSync(out, join(resolve(config.root, config.build.outDir), MODELS_URL.replaceAll('/', '')), {
        recursive: true,
      });
    },
    configureServer(server: DevServer) {
      let running = false;
      let again = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const run = () => {
        if (running) {
          again = true;
          return;
        }
        running = true;
        const child = spawn(process.execPath, command(), { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
        let output = '';
        child.stdout.on('data', (chunk) => {
          output += chunk;
        });
        child.stderr.on('data', (chunk) => {
          output += chunk;
        });
        child.on('close', (code) => {
          running = false;
          const text = output.trim();
          if (text) server.config.logger[code === 0 ? 'info' : 'error'](text, { timestamp: true });
          if (code === 0) server.ws.send({ type: 'custom', event: 'ww:assets' });
          if (again) {
            again = false;
            run();
          }
        });
      };
      const watched = [join(root, 'assets'), join(root, 'tools', 'assetkit', 'src')];
      const changed = (file: string) => {
        if (!watched.some((dir) => file.startsWith(dir)) || file.includes('node_modules')) return;
        clearTimeout(timer);
        timer = setTimeout(run, 150);
      };
      server.watcher.add(watched);
      server.watcher.on('add', changed).on('change', changed).on('unlink', changed);
      server.middlewares.use(serveModels(out));
      run();
    },
  };
}
