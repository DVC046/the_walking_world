// `pnpm release`: the static site a host serves (card M5.D4, docs/systems/release.md).
//   pnpm release [--checks full|fast|none] [--force] [--allow-dirty]
//       all checks, a production build of apps/client, no development code in it, packed as
//       releases/<version>/ (site/ to upload, release.json, CHANGES.md: the changelog since the last deploy)
//   pnpm release scan <dir>                    the development-code check alone, on any build folder
//   pnpm release serve [version] [--port N]    serves releases/<version>/site/ as a host would (its headers)
//   pnpm release deploy <host> [version] [--dry-run] [--no-tag]
//       uploads site/ to netlify | cloudflare | rsync with the keys in .env, then tags v<version>
// The version is apps/client's (`__APP_VERSION__` in the game); a shipped version is never packed again.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const client = join(root, 'apps', 'client');
const releases = join(root, 'releases');

// ── Development code: what a release must not hold ──────────────────────────────────────────────
// Strings that survive minification (names do not: `playWithCheats` is mangled in a minified build, so the replay
// player that alone calls it is found by its format string). The `profile` build (vite --mode profile) holds them all.
/** @type {readonly { text: string, what: string }[]} */
export const DEV_MARKERS = [
  { text: 'dev-spawn', what: 'the dev panel (M1.D2)' },
  { text: '__game', what: 'the dev handle window.__game' },
  { text: 'ww-replay/', what: 'the replay player (dev/replay, playWithCheats)' },
  { text: 'playWithCheats', what: 'playWithCheats (dev/cheats)' },
];
/** The dev modules' own chunks (Play.tsx imports them lazily under `import.meta.env.DEV`). */
export const DEV_CHUNKS = /^(DevPanel|DevShapes|ReplayLoad|SaveReplay)-[\w-]+\.(js|css)$/;
/** The files read: what the browser runs (sourcemaps are not run and quote the dev imports' paths). */
const SCANNED = new Set(['.js', '.mjs', '.html', '.css']);

/** Every file under `dir`, as paths relative to it with forward slashes, sorted. */
function filesOf(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => relative(dir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
    .sort();
}

/** What development code a build folder holds: one line per file and marker, empty when clean. */
export function findDevCode(dir) {
  const found = [];
  for (const file of filesOf(dir)) {
    const name = file.split('/').pop() ?? file;
    if (DEV_CHUNKS.test(name)) found.push(`${file}: a dev module's chunk`);
    if (!SCANNED.has(extname(file))) continue;
    const text = readFileSync(join(dir, file), 'utf8');
    for (const m of DEV_MARKERS) if (text.includes(m.text)) found.push(`${file}: "${m.text}" (${m.what})`);
  }
  return found;
}

// ── The host's headers: one home, written as site/_headers (Netlify, Cloudflare Pages) and used by `serve` ──
// The worker, the page and the manifests are asked again each load, else a new version reaches players a day late
// (client.md#offline); hashed files never change under their name.
const NO_CACHE = 'no-cache';
const IMMUTABLE = 'public, max-age=31536000, immutable';
/** @type {readonly [string, string][]} path pattern (a trailing * matches the rest) → Cache-Control */
export const CACHE_RULES = [
  ['/', NO_CACHE],
  ['/index.html', NO_CACHE],
  // The game's own page (the website is at `/`, docs/systems/site.md#the-route).
  ['/play/', NO_CACHE],
  ['/play/index.html', NO_CACHE],
  ['/sw.js', NO_CACHE],
  ['/manifest.webmanifest', NO_CACHE],
  ['/models/manifest.json', NO_CACHE],
  ['/assets/*', IMMUTABLE],
  ['/models/*', IMMUTABLE],
  // The website's and the loading screens' paintings, named by their hash (docs/systems/site.md#the-paintings).
  ['/art/*', IMMUTABLE],
  ['/icons/*', 'public, max-age=86400'],
];
const COMMON = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

/** The headers a path is served with (`serve`, `_headers`): its exact rule, else its folder's. */
export function headersFor(path) {
  const exact = CACHE_RULES.find(([p]) => p === path);
  const pattern = CACHE_RULES.find(([p]) => p.endsWith('*') && path.startsWith(p.slice(0, -1)));
  return { ...COMMON, 'Cache-Control': (exact ?? pattern)?.[1] ?? NO_CACHE };
}

/** The `_headers` file (Netlify, Cloudflare Pages). Both apply every rule that matches and join a header set twice,
 * so no file meets two Cache-Control rules: a folder whose files all share one value is one `/dir/*` rule, any other
 * file its own exact path (Cloudflare reads 100 rules at most). */
function headersFile(files) {
  const byPath = new Map([['/', headersFor('/')['Cache-Control']]]);
  for (const f of files) if (f !== '_headers') byPath.set(`/${f}`, headersFor(`/${f}`)['Cache-Control']);
  const rules = [];
  const folders = new Map();
  for (const [path, value] of byPath) {
    const dir = path.lastIndexOf('/') > 0 ? path.slice(0, path.indexOf('/', 1) + 1) : null;
    if (!dir) rules.push([path, value]);
    else folders.set(dir, [...(folders.get(dir) ?? []), [path, value]]);
  }
  for (const [dir, entries] of folders) {
    if (new Set(entries.map(([, v]) => v)).size === 1) rules.push([`${dir}*`, entries[0][1]]);
    else rules.push(...entries);
  }
  if (rules.length > 99) fail(`_headers needs ${rules.length + 1} rules, over Cloudflare's 100`);
  const lines = ['/*', ...Object.entries(COMMON).map(([k, v]) => `  ${k}: ${v}`)];
  for (const [path, value] of rules) lines.push(path, `  Cache-Control: ${value}`);
  return `${lines.join('\n')}\n`;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};
const fail = (message) => {
  console.error(`✖ release: ${message}`);
  process.exit(1);
};
/** Runs a command in the root with the output shown; stops the release when it fails. */
function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} failed`);
}
const clientVersion = () => JSON.parse(readFileSync(join(client, 'package.json'), 'utf8')).version;
const rulesVersion = () =>
  Number(
    /export const RULES_VERSION = (\d+);/.exec(
      readFileSync(join(root, 'packages/game-core/src/world.ts'), 'utf8'),
    )?.[1],
  );
/** `.env` as a map (never printed), under the shell's own variables (CI's secrets). */
function readEnv() {
  const env = {};
  const path = join(root, '.env');
  if (existsSync(path))
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m?.[1]) env[m[1]] = m[2]?.replace(/^(['"])(.*)\1$/, '$2') ?? '';
    }
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && v !== '') env[k] = v;
  return env;
}
/** The value after `--name`, or undefined. */
function option(args, name) {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : undefined;
}
/** The arguments that are not options or their values. */
function positional(args, valued = []) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (a.startsWith('--')) {
      if (valued.includes(a.slice(2))) i++;
    } else out.push(a);
  }
  return out;
}
/** The commit a tag names, or null. */
const tagCommit = (tag) => tryGit('rev-list', '-n', '1', tag);

// ── The changelog's section: lines added since the last deployed version (its tag) ─────────────
const LOGS = ['docs/project/changelog.md', 'docs/project/archive'];
/** Every changelog line (the live file and the archive's rotated ones) at a commit, or in the tree. */
function changelogLines(commit) {
  const texts = [];
  if (commit) {
    for (const path of tryGit('ls-tree', '-r', '--name-only', commit, '--', ...LOGS)?.split('\n') ?? [])
      if (/changelog[^/]*\.md$/.test(path)) texts.push(tryGit('show', `${commit}:${path}`) ?? '');
  } else {
    texts.push(readFileSync(join(root, LOGS[0]), 'utf8'));
    const archive = join(root, LOGS[1]);
    for (const f of existsSync(archive) ? readdirSync(archive) : [])
      if (/^changelog.*\.md$/.test(f)) texts.push(readFileSync(join(archive, f), 'utf8'));
  }
  return texts.flatMap((t) => t.split(/\r?\n/)).filter((l) => /^- \d{4}-\d{2}-\d{2} /.test(l));
}
function changesSince(tag, version) {
  const before = new Set(tag ? changelogLines(tag) : []);
  const lines = changelogLines(null).filter((l) => !before.has(l));
  const since = tag ? `The changelog since ${tag}` : 'The first release: the whole changelog';
  return `# The Walking World ${version}\n\n${since} (docs/project/changelog.md).\n\n${lines.join('\n')}\n`;
}

// ── pnpm release ─────────────────────────────────────────────────────────────────────────────────
function pack(args) {
  const checks = option(args, 'checks') ?? 'full';
  if (!['full', 'fast', 'none'].includes(checks)) fail('--checks is full, fast or none');
  const version = clientVersion();
  const commit = git('rev-parse', 'HEAD');
  const dirty = git('status', '--porcelain', '--untracked-files=no') !== '';
  if (dirty && !args.includes('--allow-dirty'))
    fail('the tree has changes: a release is a commit (commit them, or --allow-dirty for a trial)');
  const shipped = tagCommit(`v${version}`);
  if (shipped && shipped !== commit && !args.includes('--force'))
    fail(`v${version} shipped at ${shipped.slice(0, 8)}: raise "version" in apps/client/package.json`);

  const out = join(releases, version);
  const site = join(out, 'site');
  if (existsSync(out)) {
    if (!args.includes('--force')) fail(`${relative(root, out)} exists (--force replaces it)`);
    rmSync(out, { recursive: true, force: true });
  }

  console.log(`→ release ${version} at ${commit.slice(0, 8)}: checks ${checks}`);
  run('pnpm', ['-s', 'gen']);
  if (checks === 'full') run('pnpm', ['-s', 'quiet', 'check']);
  if (checks === 'fast') run('pnpm', ['-s', 'quiet', 'check:fast']);

  // A production build (vite.config.ts: never the profile's dev handle), straight into the folder.
  mkdirSync(out, { recursive: true });
  const vite = join(client, 'node_modules', 'vite', 'bin', 'vite.js');
  const built = spawnSync(
    process.execPath,
    [vite, 'build', '--mode', 'production', '--outDir', site, '--emptyOutDir', '--logLevel', 'warn'],
    { cwd: client, stdio: 'inherit' },
  );
  if (built.status !== 0) fail('the build failed');

  const dev = findDevCode(site);
  if (dev.length > 0) {
    rmSync(out, { recursive: true, force: true });
    fail(`the build holds development code, nothing packed:\n  ${dev.join('\n  ')}`);
  }
  writeFileSync(join(site, '_headers'), headersFile(filesOf(site)));

  const files = filesOf(site);
  const bytes = files.reduce((n, f) => n + statSync(join(site, f)).size, 0);
  const worker = /const VERSION = '([0-9a-f]+)';/.exec(readFileSync(join(site, 'sw.js'), 'utf8'))?.[1];
  const lastTag = tryGit('describe', '--tags', '--abbrev=0', '--match', 'v*');
  const env = readEnv();
  const record = {
    version,
    commit,
    dirty,
    builtAt: new Date().toISOString(),
    rulesVersion: rulesVersion(),
    worker,
    checks,
    metrics: env.VITE_METRICS_URL ? 'collector set' : 'off',
    files: files.length,
    bytes,
    sha256: createHash('sha256')
      .update(
        files
          .map(
            (f) =>
              `${f}\n${createHash('sha256')
                .update(readFileSync(join(site, f)))
                .digest('hex')}`,
          )
          .join('\n'),
      )
      .digest('hex'),
    since: lastTag,
  };
  writeFileSync(join(out, 'release.json'), `${JSON.stringify(record, null, 2)}\n`);
  writeFileSync(join(out, 'CHANGES.md'), changesSince(lastTag, version));
  const mb = (bytes / 1024 / 1024).toFixed(1);
  console.log(
    `✔ ${relative(root, out)}: ${files.length} files, ${mb} MB, worker ${worker}, rules ${record.rulesVersion}`,
  );
  console.log(
    `  try it: pnpm release serve ${version} · ship it: pnpm release deploy <netlify|cloudflare|rsync>`,
  );
}

// ── pnpm release scan <dir> ──────────────────────────────────────────────────────────────────────
function scan(args) {
  const dir = positional(args)[0];
  if (!dir || !existsSync(dir)) fail('usage: pnpm release scan <build folder>');
  const dev = findDevCode(resolve(dir));
  if (dev.length > 0) fail(`development code in ${dir}:\n  ${dev.join('\n  ')}`);
  console.log(`✔ no development code in ${dir}`);
}

/** The newest packed version, or the one named. */
function pickVersion(named) {
  if (named) return named;
  if (!existsSync(releases)) fail('no release packed yet: pnpm release');
  const all = readdirSync(releases).filter((v) => existsSync(join(releases, v, 'release.json')));
  const newest = all.sort(
    (a, b) => statSync(join(releases, b)).mtimeMs - statSync(join(releases, a)).mtimeMs,
  )[0];
  return newest ?? fail('no release packed yet: pnpm release');
}

// ── pnpm release serve ───────────────────────────────────────────────────────────────────────────
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
};

function serve(args) {
  const version = pickVersion(positional(args, ['port'])[0]);
  const site = join(releases, version, 'site');
  if (!existsSync(site)) fail(`no ${relative(root, site)}`);
  const slot = Number(readEnv().DEV_SLOT ?? 0) || 0;
  const port = Number(option(args, 'port')) || 5536 + 10 * slot;
  createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
    const file = normalize(join(site, path.endsWith('/') ? `${path}index.html` : path));
    if (
      !file.startsWith(site + sep) ||
      !existsSync(file) ||
      !statSync(file).isFile() ||
      path === '/_headers'
    ) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
      return;
    }
    const body = readFileSync(file);
    res.writeHead(200, {
      ...headersFor(path),
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }).listen(port, () => console.log(`→ release ${version} on http://localhost:${port}/ (Ctrl+C stops it)`));
}

// ── pnpm release deploy <host> ───────────────────────────────────────────────────────────────────
// Each host: the .env keys it needs and the command (names only are ever printed).
const HOSTS = {
  netlify: {
    keys: ['NETLIFY_AUTH_TOKEN', 'NETLIFY_SITE_ID'],
    command: (site, env) => [
      'npx',
      ['--yes', 'netlify-cli', 'deploy', '--dir', site, '--prod', '--site', env.NETLIFY_SITE_ID],
    ],
  },
  cloudflare: {
    keys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_PAGES_PROJECT'],
    command: (site, env) => [
      'npx',
      [
        '--yes',
        'wrangler',
        'pages',
        'deploy',
        site,
        '--project-name',
        env.CLOUDFLARE_PAGES_PROJECT,
        '--branch',
        'main',
      ],
    ],
  },
  // Any server over SSH; it must send the headers itself (docs/systems/release.md#hosts).
  rsync: {
    keys: ['DEPLOY_RSYNC_TARGET'],
    command: (site, env) => [
      'rsync',
      ['-az', '--delete', '--exclude', '_headers', `${site}/`, env.DEPLOY_RSYNC_TARGET],
    ],
  },
};

function deploy(args) {
  const [host, named] = positional(args);
  const target = HOSTS[host ?? ''];
  if (!target)
    fail(`usage: pnpm release deploy <${Object.keys(HOSTS).join('|')}> [version] [--dry-run] [--no-tag]`);
  const version = pickVersion(named);
  const out = join(releases, version);
  const record = JSON.parse(readFileSync(join(out, 'release.json'), 'utf8'));
  if (record.dirty || record.checks !== 'full')
    fail(
      `${version} was a trial (checks ${record.checks}${record.dirty ? ', a changed tree' : ''}): pnpm release --force`,
    );
  const dev = findDevCode(join(out, 'site'));
  if (dev.length > 0) fail(`development code in ${version}:\n  ${dev.join('\n  ')}`);
  const tag = `v${version}`;
  const shipped = tagCommit(tag);
  if (shipped && shipped !== record.commit)
    fail(`${tag} shipped at ${shipped.slice(0, 8)}, this is ${record.commit.slice(0, 8)}`);

  const env = readEnv();
  const missing = target.keys.filter((k) => !env[k]);
  if (missing.length > 0) fail(`set ${missing.join(', ')} in .env (docs/systems/release.md#hosts)`);
  const [cmd, cmdArgs] = target.command(join(out, 'site'), env);
  const shown = cmdArgs.map((a) =>
    Object.values(env).includes(a) && a.length > 0 && !a.includes(sep) ? '<from .env>' : a,
  );
  console.log(`→ deploy ${version} to ${host}: ${cmd} ${shown.join(' ')}`);
  if (args.includes('--dry-run')) return;
  const r = spawnSync(cmd, cmdArgs, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...Object.fromEntries(target.keys.map((k) => [k, env[k]])) },
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) fail(`the deploy to ${host} failed: the host still serves what it served`);
  console.log(`✔ ${version} is live on ${host}`);
  // The tag marks what players have: the next release's CHANGES.md starts after it.
  if (args.includes('--no-tag') || shipped) return;
  git('tag', '-a', tag, record.commit, '-m', `The Walking World ${version} (${host})`);
  const pushed = spawnSync('git', ['push', 'origin', tag], { cwd: root, stdio: 'inherit' });
  if (pushed.status !== 0) console.warn(`⚠ ${tag} is tagged here but not pushed: git push origin ${tag}`);
}

// ── main ─────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [sub, ...rest] = process.argv.slice(2);
  if (sub === 'scan') scan(rest);
  else if (sub === 'serve') serve(rest);
  else if (sub === 'deploy') deploy(rest);
  else pack(process.argv.slice(2));
}
