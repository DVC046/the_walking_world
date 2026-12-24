// PreToolUse hook on Read (.claude/settings.json): the logs are searched, never read whole
// (docs/project/context-budgets.md#session-habits-that-save-tokens). A Read of one of them goes ahead
// only when the lines it asks for (its `offset` and `limit`; Read's default is 2000 lines) come to at
// most MAX_BYTES: the last lines to append to, one section. Their lines run long, so the bytes are
// measured, not the lines. Anything bigger is refused with how to search it instead. Any other file,
// tool or input the hook cannot parse passes untouched: the guard never stands in the way of other work.
import { existsSync, readFileSync } from 'node:fs';

const LOGS = ['docs/project/changelog.md', 'docs/project/playtest.md', 'docs/project/debt.md'];
const MAX_BYTES = 8_000; // ≈ 2k tokens
const READ_DEFAULT_LINES = 2000;

/** The refusal's text for a Read, or null when it may go ahead. */
function verdict(toolInput) {
  const file = String(toolInput?.file_path ?? '');
  const path = file.replace(/\\/g, '/').toLowerCase();
  const log = LOGS.find((l) => path === l || path.endsWith(`/${l}`));
  if (!log || !existsSync(file)) return null;
  const lines = readFileSync(file, 'utf8').split('\n');
  if (lines.at(-1) === '') lines.pop();
  const start = Math.max(0, (Number(toolInput.offset) || 1) - 1);
  const count = Number(toolInput.limit) > 0 ? Number(toolInput.limit) : READ_DEFAULT_LINES;
  if (Buffer.byteLength(lines.slice(start, start + count).join('\n')) <= MAX_BYTES) return null;
  // The last lines that fit, at most ten: enough to see the format and append after them.
  let from = lines.length;
  let bytes = 0;
  while (from > 0 && lines.length - from < 10 && bytes + Buffer.byteLength(lines[from - 1]) <= MAX_BYTES)
    bytes += Buffer.byteLength(lines[--from]);
  return [
    `${log} is a log: searched, never read whole (docs/project/context-budgets.md).`,
    `Search it: grep -n -i '<area, id or word>' ${log}.`,
    `To append: Read it with offset ${from + 1} (it has ${lines.length} lines), then add your line at the end.`,
    log.endsWith('changelog.md') ? 'Changelog lines come from `pnpm work done` or `pnpm work log`.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
const reason = input?.tool_name === 'Read' ? verdict(input.tool_input) : null;
if (reason)
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }),
  );
