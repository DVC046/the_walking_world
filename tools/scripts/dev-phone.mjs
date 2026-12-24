// `pnpm dev:phone` (card M0.D2, docs/project/setup.md#a-phone): the client on the local network for a real
// phone. Regenerates, starts Vite with --host on this slot's port, and once it is up prints the page's
// address as a QR code, with a note when the Windows firewall is likely to keep the phone out.
// Ported from underkeep's script (no server and no run drop here: there is no server before the MVP).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[A-Za-z]`, 'g');

function readEnv() {
  const path = join(root, '.env');
  const env = {};
  if (!existsSync(path)) return env;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

const env = { ...readEnv(), ...process.env };
const slot = Number(env.DEV_SLOT ?? 0) || 0;
// The same rule as apps/client/vite.config.ts.
const clientPort = Number(env.CLIENT_PORT) || 5530 + 10 * slot;

/** This machine's IPv4 addresses on the network, the likeliest first (a home or office LAN before VMs). */
export function lanAddresses(interfaces = networkInterfaces()) {
  const found = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || a.address.startsWith('169.254.')) continue;
      const virtual = /vEthernet|WSL|VirtualBox|VMware|Docker|Hyper-V|Loopback|vbox|utun|tailscale/i.test(
        name,
      );
      const home = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      found.push({ name, address: a.address, rank: (virtual ? 2 : 0) + (home ? 0 : 1) });
    }
  }
  return found.sort((a, b) => a.rank - b.rank);
}

/**
 * What the inbound rules of `netsh advfirewall firewall show rule name=all dir=in verbose` say about
 * this Node on TCP: the profiles (domain, private, public) it is allowed and blocked on. Null when the
 * output cannot be read (another language, no netsh).
 */
export function nodeFirewall(text, program) {
  const blocks = text.split(/\r?\n(?=Rule Name:)/);
  if (blocks.length < 2) return null;
  const want = program.toLowerCase();
  const allow = new Set();
  const block = new Set();
  for (const b of blocks) {
    const field = (key) => new RegExp(`^${key}:\\s*(.*)$`, 'mi').exec(b)?.[1].trim() ?? '';
    if (field('Program').toLowerCase() !== want) continue;
    if (field('Enabled') !== 'Yes' || !/^(TCP|Any)$/i.test(field('Protocol'))) continue;
    const profiles = field('Profiles').toLowerCase();
    const on = profiles === 'any' ? ['domain', 'private', 'public'] : profiles.split(',');
    const set = /^block/i.test(field('Action')) ? block : allow;
    for (const p of on) set.add(p.trim());
  }
  return { allow, block };
}

/** The lines to print about the firewall, given the rules and the active network's category. */
export function firewallNote(rules, category) {
  const fix =
    'Windows Security > Firewall & network protection > Allow an app through firewall > Node.js: tick Private.';
  const lines = [];
  const profile = (category ?? '').toLowerCase();
  if (profile === 'public')
    lines.push(
      '  ⚠ This network is Public to Windows: make it Private (Settings > Network > its Properties), or the phone may not connect.',
    );
  if (!rules) {
    lines.push(`  If the phone cannot connect: ${fix}`);
    return lines;
  }
  // The firewall's profile for the active network; private when it could not be read.
  const key = profile === 'domainauthenticated' ? 'domain' : profile === 'public' ? 'public' : 'private';
  if (rules.block.has(key))
    lines.push(
      `  ✖ A firewall rule blocks Node.js on ${key} networks: the phone cannot connect. Fix: ${fix}`,
    );
  else if (!rules.allow.has(key))
    lines.push(
      `  ⚠ No firewall rule lets Node.js in on ${key} networks: allow it (Private) when Windows asks, or: ${fix}`,
    );
  return lines;
}

/** Windows only: reads the firewall rules and the network category (both readable without admin rights). */
function checkFirewall() {
  if (process.platform !== 'win32') return [];
  const netsh = spawnSync(
    'netsh',
    ['advfirewall', 'firewall', 'show', 'rule', 'name=all', 'dir=in', 'verbose'],
    {
      encoding: 'utf8',
      windowsHide: true,
    },
  );
  const ps = spawnSync(
    'powershell',
    ['-NoProfile', '-Command', '(Get-NetConnectionProfile | Select-Object -First 1).NetworkCategory'],
    { encoding: 'utf8', windowsHide: true },
  );
  const rules = netsh.status === 0 ? nodeFirewall(netsh.stdout, process.execPath) : null;
  return firewallNote(rules, ps.status === 0 ? ps.stdout.trim() : '');
}

async function banner() {
  const [best, ...others] = lanAddresses();
  if (!best) {
    console.log('\n✖ no network address: is this machine on Wi-Fi or a cable?\n');
    return;
  }
  const url = `http://${best.address}:${clientPort}/`;
  const qr = await QRCode.toString(url, { type: 'terminal', small: true });
  console.log(`\n${qr}`);
  console.log(`  On the phone (same network): ${url}   (${best.name})`);
  for (const o of others) console.log(`  or: http://${o.address}:${clientPort}/   (${o.name})`);
  for (const line of checkFirewall()) console.log(line);
  console.log('  Plain http gives WebGL 2. WebGPU: the USB way in docs/project/setup.md#a-phone.\n');
}

function run(name, args, onLine) {
  const child = spawn('pnpm', args, { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const tag = name.padEnd(6);
  let rest = '';
  const feed = (chunk) => {
    rest += chunk.toString('utf8');
    const lines = rest.split(/\r?\n/);
    rest = lines.pop() ?? '';
    for (const line of lines) {
      console.log(`${tag} │ ${line}`);
      onLine?.(line.replace(ANSI, ''));
    }
  };
  child.stdout.on('data', feed);
  child.stderr.on('data', feed);
  return child;
}

function stop(child) {
  if (child.exitCode !== null || !child.pid) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const gen = spawnSync('pnpm', ['gen'], { cwd: root, shell: true, stdio: 'inherit' });
  if (gen.status !== 0) process.exit(gen.status ?? 1);
  // The banner waits until Vite is ready and its start-up lines (addresses, the asset build) have
  // settled for a moment, so the QR code is the last thing on the screen.
  let ready = false;
  let timer = null;
  const client = run('client', ['-F', '@ww/client', 'dev', '--host'], (line) => {
    if (timer === false) return;
    if (/ready in/i.test(line)) ready = true;
    if (!ready) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = false;
      void banner();
    }, 1000);
  });
  const quit = () => {
    stop(client);
    process.exit(0);
  };
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
  client.on('exit', (code) => process.exit(code ?? 0));
}
