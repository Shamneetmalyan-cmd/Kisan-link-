import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const database = spawn('docker', ['compose', 'up', '-d', '--wait', 'db'], { cwd: root, stdio: 'inherit', env: process.env });
const databaseExit = await new Promise((resolve) => {
  database.once('error', (error) => resolve({ code: 1, error }));
  database.once('exit', (code, signal) => resolve({ code, signal }));
});

if (databaseExit.code !== 0) {
  console.error('Could not start PostgreSQL. Make sure Docker Desktop is running and `docker compose up -d --wait db` succeeds.');
  if (databaseExit.error) console.error(databaseExit.error.message);
  process.exit(databaseExit.code ?? 1);
}

const api = spawn(process.execPath, [join(root, 'server', 'index.mjs')], { cwd: root, stdio: 'inherit', env: process.env });
const web = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js')], { cwd: root, stdio: 'inherit', env: process.env });
let stopping = false;
const stop = (code = 0) => {
  if (stopping) return;
  stopping = true;
  api.kill(); web.kill();
  process.exitCode = code;
};
api.once('error', (error) => { console.error('Could not start the API server:', error.message); stop(1); });
web.once('error', (error) => { console.error('Could not start Vite:', error.message); stop(1); });
api.once('exit', (code) => { if (!stopping) stop(code || 0); });
web.once('exit', (code) => { if (!stopping) stop(code || 0); });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop(0));
