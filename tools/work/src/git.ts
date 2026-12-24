import { execFileSync, spawnSync } from 'node:child_process';
import type { Commit } from './guard.ts';
import { type Record_, readRecord } from './state.ts';

export function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

/** Runs git and reports success instead of throwing. */
export function tryGit(root: string, args: string[]): { ok: boolean; out: string } {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

/** Unix seconds of the last commit whose message names the task, or undefined. */
export function lastCommitFor(root: string, taskId: string): number | undefined {
  const r = tryGit(root, ['log', '-1', '--format=%ct', '--fixed-strings', `--grep=${taskId}`]);
  const n = Number(r.out);
  return r.ok && n > 0 ? n : undefined;
}

export function hasRemote(root: string): boolean {
  return tryGit(root, ['remote', 'get-url', 'origin']).ok;
}

export function currentBranch(root: string): string {
  return tryGit(root, ['rev-parse', '--abbrev-ref', 'HEAD']).out;
}

/** Commits in `base..HEAD`, oldest first, merges left out. */
export function outgoingCommits(root: string, base: string): Commit[] {
  const r = tryGit(root, ['log', '--reverse', '--no-merges', '--format=%H%x09%s', `${base}..HEAD`]);
  if (!r.ok || !r.out) return [];
  return r.out.split('\n').map((line) => {
    const [hash, ...subject] = line.split('\t');
    return { hash: hash as string, subject: subject.join('\t') };
  });
}

/** The claims as they were at a revision. */
export function claimsAt(root: string, rev: string): Map<string, Record_> {
  const out = new Map<string, Record_>();
  const list = tryGit(root, ['ls-tree', '--name-only', rev, 'work/claims/']);
  if (!list.ok) return out;
  for (const path of list.out.split('\n').filter((p) => p.endsWith('.md') && !p.endsWith('README.md'))) {
    const fields = readRecord(tryGit(root, ['show', `${rev}:${path}`]).out);
    const task = fields.task ?? path.replace(/^.*\/|\.md$/g, '');
    out.set(task, { task, by: fields.by ?? '?', fields });
  }
  return out;
}

/** Files added under a directory in a range of commits. */
export function addedFiles(root: string, range: string, dir: string): string[] {
  const r = tryGit(root, ['diff', '--name-only', '--diff-filter=A', range, '--', dir]);
  return r.ok ? r.out.split('\n').filter(Boolean) : [];
}

/** Whether a rebase stopped half way (a conflict), as opposed to a pull that never reached the remote. */
export function rebaseInProgress(root: string): boolean {
  return tryGit(root, ['rev-parse', '--verify', '--quiet', 'REBASE_HEAD']).ok;
}
