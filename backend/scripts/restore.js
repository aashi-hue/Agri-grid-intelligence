import 'dotenv/config';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const suppliedInput = process.argv[2];
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
if (!suppliedInput) throw new Error('Usage: npm run db:restore -- ./backups/backup.archive.gz');
const input = resolve(suppliedInput);
if (!existsSync(input)) throw new Error('The specified backup archive does not exist.');
if (process.env.CONFIRM_DATABASE_RESTORE !== 'YES') throw new Error('Restore is destructive. Set CONFIRM_DATABASE_RESTORE=YES only after confirming the target database and backup file.');

const child = spawn('mongorestore', ['--uri', process.env.MONGODB_URI, '--archive', input, '--gzip', '--drop'], { stdio: 'inherit' });
const code = await new Promise((resolveCode, reject) => {
  child.once('error', reject);
  child.once('close', resolveCode);
});
if (code !== 0) throw new Error(`mongorestore exited with code ${code}`);
console.log('Database restore completed. Verify the website and records before reopening traffic.');
