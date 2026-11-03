import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dataDir = process.env.IRONCLAD_DATA_DIR || '/data';
mkdirSync(dataDir, { recursive: true });
const secretPath = path.join(dataDir, 'account-ip-salt');
if (!existsSync(secretPath)) writeFileSync(secretPath, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
const salt = readFileSync(secretPath, 'utf8').trim();
const configPath = path.resolve('dist/server/wrangler.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const database = config.d1_databases?.find(entry => entry.binding === 'DB');
if (!database) throw Error('Built game is missing the DB binding.');
database.migrations_dir = path.resolve('drizzle');
config.vars = { ...config.vars, ACCOUNT_IP_SALT: salt, ADMIN_USER_IDS: process.env.ADMIN_USER_IDS || 'ironclad-local-demo', IRONCLAD_LOCAL_DEMO: '1' };
writeFileSync(configPath, JSON.stringify(config));

const cli = path.resolve('node_modules/wrangler/bin/wrangler.js');
const common = ['--config', configPath, '--local', '--persist-to', dataDir];
const migration = spawnSync(process.execPath, [cli, 'd1', 'migrations', 'apply', 'DB', ...common], { stdio: 'inherit', env: { ...process.env, CI: '1' } });
if (migration.error) throw migration.error;
if (migration.status !== 0) process.exit(migration.status || 1);

const { spawn } = await import('node:child_process');
const worker = spawn(process.execPath, [
  '--import', pathToFileURL(path.resolve('scripts/sites-env.mjs')).href, cli, 'dev',
  ...common, '--ip', '0.0.0.0', '--port', '8787', '--inspector-port', '0',
], { stdio: 'inherit', env: process.env });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => worker.kill(signal));
worker.on('exit', (code, signal) => {
  if (signal) process.exit(128 + (signal === 'SIGINT' ? 2 : 15));
  process.exit(code ?? 1);
});
