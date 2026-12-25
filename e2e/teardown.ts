// The global teardown: frees the e2e ports. Playwright stops its web servers, but on Windows the
// pnpm → node chains can outlive their shell and keep a port, failing the next run's strict port.
import { execSync } from 'node:child_process';

function listeners(port: number): number[] {
  try {
    if (process.platform === 'win32') {
      const out = execSync('netstat -ano -p tcp', { encoding: 'utf8' });
      return out
        .split('\n')
        .filter((l) => l.includes('LISTENING') && new RegExp(`[:.]${port}\\s`).test(l))
        .map((l) => Number(l.trim().split(/\s+/).pop()))
        .filter((pid) => pid > 0);
    }
    return execSync(`lsof -ti tcp:${port} -sTCP:LISTEN`, { encoding: 'utf8' })
      .split('\n')
      .map(Number)
      .filter((pid) => pid > 0);
  } catch {
    return []; // nothing listening (lsof exits 1)
  }
}

export default function teardown(): void {
  const slot = Number(process.env.DEV_SLOT ?? 0) || 0;
  // The dev client, and the previews of builds (fixtures/build.ts: offline, load, profile).
  for (const port of [5535, 5537, 5538, 5539].map((p) => p + 10 * slot)) {
    for (const pid of new Set(listeners(port))) {
      try {
        if (process.platform === 'win32') execSync(`taskkill /pid ${pid} /t /f`, { stdio: 'ignore' });
        else process.kill(pid, 'SIGTERM');
        console.log(`e2e teardown: freed port ${port} (pid ${pid})`);
      } catch {
        // already gone
      }
    }
  }
}
