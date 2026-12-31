import { mkdir, chmod } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
process.umask(0o077);
const data = path.resolve(process.env.DATA_DIR || './data');
process.env.DATABASE_URL ||= 'file:' + path.join(data, 'autolux.db').replaceAll('\\', '/');
process.env.UPLOAD_DIR ||= path.join(data, 'uploads');
process.env.PORT ||= '3000';
process.env.HOSTNAME = process.env.APP_HOSTNAME || '0.0.0.0';
await mkdir(data, { recursive: true, mode: 0o700 });
await mkdir(process.env.UPLOAD_DIR, { recursive: true, mode: 0o700 });
await chmod(data, 0o700);
function task(file, args = []) {
  const result = spawnSync(process.execPath, [file, ...args], { stdio: 'inherit', env: process.env });
  if (result.error || result.status !== 0) throw new Error('Application setup failed; the server was not started.');
}
task(require.resolve('prisma/build/index.js'), ['migrate', 'deploy']);
if (process.env.ALLOW_DEMO_SEED === 'true') task(require.resolve('tsx/cli'), ['prisma/seed.ts']);
task('scripts/check-ready.mjs');
const server = spawn(process.execPath, ['.next/standalone/server.js'], { stdio: 'inherit', env: process.env });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('error', () => { process.exitCode = 1; });
server.on('exit', code => { process.exitCode = code ?? 1; });
