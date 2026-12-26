import 'dotenv/config';
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
const output = resolve(process.argv[2] || `./backups/agrigrid-${new Date().toISOString().replace(/[:.]/g, '-')}.archive.gz`);
mkdirSync(dirname(output), { recursive: true });
const child = spawn('mongodump', ['--uri', process.env.MONGODB_URI, '--archive', '--gzip'], { stdio: ['ignore', 'pipe', 'inherit'] });
const file = createWriteStream(output, { mode: 0o600 });
const closePromise = new Promise((resolveCode, reject) => {
  child.once('error', reject);
  child.once('close', resolveCode);
});
try {
  await pipeline(child.stdout, file);
  const code = await closePromise;
  if (code !== 0) throw new Error(`mongodump exited with code ${code}`);
  console.log(`Backup created: ${output}`);
} catch (error) {
  child.kill();
  throw error;
}
