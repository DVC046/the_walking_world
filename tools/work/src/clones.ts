// Test helper: two people on one main, for real. A bare remote, a clone per person, the CLI run as
// each of them (WORK_ROOT, DEV_NAME, DEV_SLOT) and the pre-push guard installed as their git hook.
// Used by claims.test.ts and two-clones.slow.test.ts.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = slash(resolve(dirname(fileURLToPath(import.meta.url)), 'cli.ts'));
const NODE = slash(process.execPath);

const MILESTONE = `# M9 · Sample (mvp)

## Lane A

${['A1', 'A2', 'A3', 'A4']
  .map(
    (n) => `### M9.${n} · Card ${n}
- lane: A · size: S · needs: —
- touches: src/${n.toLowerCase()}/**
- read: docs/a.md
- do: Build ${n}.
- done when: green.
`,
  )
  .join('\n')}`;

export interface Person {
  name: string;
  slot: number;
  dir: string;
}

export interface Ran {
  status: number | null;
  out: string;
}

function slash(path: string): string {
  return path.replace(/\\/g, '/');
}

function run(cmd: string, args: string[], cwd: string, env: Record<string, string> = {}): Ran {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

function envOf(p: Person): Record<string, string> {
  return { WORK_ROOT: p.dir, DEV_NAME: p.name, DEV_SLOT: String(p.slot) };
}

/** The CLI as a shell line, run as someone (for hooks). */
export function cliLine(p: Person, args: string): string {
  return `WORK_ROOT="${slash(p.dir)}" DEV_NAME=${p.name} DEV_SLOT=${p.slot} "${NODE}" --experimental-strip-types --no-warnings "${CLI}" ${args}`;
}

export class Team {
  readonly tmp = mkdtempSync(join(tmpdir(), 'ww-work-'));
  readonly bare = join(this.tmp, 'origin.git');
  readonly alice: Person;
  readonly bob: Person;

  constructor() {
    run('git', ['init', '--quiet', '--bare', '-b', 'main', this.bare], this.tmp);
    const seed = join(this.tmp, 'seed');
    run('git', ['init', '--quiet', '-b', 'main', seed], this.tmp);
    mkdirSync(join(seed, 'docs', 'milestones'), { recursive: true });
    writeFileSync(join(seed, 'docs', 'milestones', 'M9-sample.md'), MILESTONE);
    // `pnpm work done` appends its summary to the changelog, as on main.
    mkdirSync(join(seed, 'docs', 'project'), { recursive: true });
    writeFileSync(join(seed, 'docs', 'project', 'changelog.md'), '# Changelog\n');
    writeFileSync(join(seed, '.gitignore'), '.work/\n');
    const id = ['-c', 'user.name=seed', '-c', 'user.email=seed@example.test'];
    run('git', [...id, 'add', '.'], seed);
    run('git', [...id, 'commit', '--quiet', '-m', 'seed'], seed);
    run('git', ['push', '--quiet', this.bare, 'main'], seed);
    this.alice = this.clone('alice', 0);
    this.bob = this.clone('bob', 1);
  }

  private clone(name: string, slot: number): Person {
    const dir = join(this.tmp, name);
    const cloned = run('git', ['clone', '--quiet', this.bare, dir], this.tmp);
    if (cloned.status !== 0) throw new Error(cloned.out);
    const p = { name, slot, dir };
    this.git(p, 'config', 'user.name', name);
    this.git(p, 'config', 'user.email', `${name}@example.test`);
    this.git(p, 'config', 'core.hooksPath', slash(join(this.tmp, `hooks-${name}`)));
    this.hook(p, '');
    return p;
  }

  /** Installs someone's pre-push hook: `before` (shell lines), then the card guard. */
  hook(p: Person, before: string): void {
    const dir = join(this.tmp, `hooks-${p.name}`);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'pre-push');
    writeFileSync(file, `#!/bin/sh\n${before}\n${cliLine(p, 'guard --base origin/main')}\n`);
    chmodSync(file, 0o755);
  }

  work(p: Person, ...args: string[]): Ran {
    return run(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', CLI, ...args],
      p.dir,
      envOf(p),
    );
  }

  git(p: Person | string, ...args: string[]): Ran {
    return typeof p === 'string' ? run('git', args, p) : run('git', args, p.dir, envOf(p));
  }

  /** What `pnpm sync` does for the board: pull, then the inbox since the old HEAD. */
  sync(p: Person): string {
    const before = this.git(p, 'rev-parse', 'HEAD').out.trim();
    const pulled = this.git(p, 'pull', '--quiet', '--rebase', '--autostash', 'origin', 'main');
    if (pulled.status !== 0) throw new Error(pulled.out);
    return this.work(p, 'inbox', '--since', before).out;
  }

  onMain(path: string): string {
    return this.git(this.bare, 'show', `main:${path}`).out;
  }

  /** Commits subjects and paths that are not on main yet. */
  unpushed(p: Person): string {
    return this.git(p, 'log', '--oneline', 'origin/main..HEAD').out.trim();
  }

  commitFile(p: Person, path: string, subject: string): void {
    mkdirSync(dirname(join(p.dir, path)), { recursive: true });
    writeFileSync(join(p.dir, path), `${subject}\n`);
    this.git(p, 'add', path);
    const committed = this.git(p, 'commit', '--quiet', '-m', subject);
    if (committed.status !== 0) throw new Error(committed.out);
  }

  dispose(): void {
    rmSync(this.tmp, { recursive: true, force: true });
  }
}
