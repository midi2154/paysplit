import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';

const repoRoot = resolve(import.meta.dirname, '../../../..');
const dataDir = join(repoRoot, '.pgdata');
const logFile = join(dataDir, 'server.log');
const port = Number(process.env.EMBEDDED_PG_PORT ?? 55432);
const user = 'postgres';
const password = 'postgres';
const databaseUrl =
  process.env.DATABASE_URL ?? `postgres://${user}:${password}@localhost:${port}/paysplit`;

function pgBinary(name: string): string | null {
  const pkg =
    process.platform === 'win32'
      ? '@embedded-postgres/windows-x64'
      : process.platform === 'darwin'
        ? '@embedded-postgres/darwin-x64'
        : '@embedded-postgres/linux-x64';
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [
    join(repoRoot, 'node_modules', pkg, 'native', 'bin', exe),
    join(process.cwd(), 'node_modules', pkg, 'native', 'bin', exe),
    join(process.cwd(), '..', '..', 'node_modules', pkg, 'native', 'bin', exe),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

async function canConnect(url: string): Promise<boolean> {
  const client = postgres(url, { max: 1, connect_timeout: 2, idle_timeout: 1, prepare: false });
  try {
    await client`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    await client.end({ timeout: 1 }).catch(() => undefined);
  }
}

async function ensureInitialised(): Promise<void> {
  if (existsSync(join(dataDir, 'PG_VERSION'))) return;
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user,
    password,
    port,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });
  await pg.initialise();
}

async function start(): Promise<void> {
  if (process.env.SKIP_EMBEDDED_DB === '1' || process.env.CI) {
    console.log('SKIP_EMBEDDED_DB/CI set — using the external DATABASE_URL.');
    return;
  }
  if (await canConnect(databaseUrl)) {
    console.log(`Postgres already reachable on port ${port}.`);
    return;
  }
  await ensureInitialised();
  const pgCtl = pgBinary('pg_ctl');
  if (!pgCtl) throw new Error('pg_ctl not found in embedded-postgres binaries');
  const started = spawnSync(
    pgCtl,
    ['-D', dataDir, '-l', logFile, '-o', `-p ${port}`, '-w', 'start'],
    { stdio: 'inherit' },
  );
  if (started.status !== 0) {
    throw new Error(`pg_ctl start failed with status ${started.status}`);
  }
  for (let i = 0; i < 40; i += 1) {
    if (await canConnect(`postgres://${user}:${password}@localhost:${port}/postgres`)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const admin = postgres(`postgres://${user}:${password}@localhost:${port}/postgres`, {
    max: 1,
    prepare: false,
  });
  try {
    for (const name of ['paysplit', 'paysplit_test']) {
      const exists = await admin`select 1 from pg_database where datname = ${name}`;
      if (exists.length === 0) await admin.unsafe(`create database ${name}`);
    }
  } finally {
    await admin.end({ timeout: 1 }).catch(() => undefined);
  }
  console.log(`Postgres listening on port ${port} (data: ${dataDir})`);
  process.exit(0);
}

async function ensure(): Promise<void> {
  if (process.env.SKIP_EMBEDDED_DB === '1' || process.env.CI) return;
  if (await canConnect(databaseUrl)) return;
  await start();
}

function stop(): void {
  const pgCtl = pgBinary('pg_ctl');
  if (!pgCtl || !existsSync(dataDir)) {
    console.log('No embedded Postgres data directory to stop.');
    return;
  }
  const result = spawnSync(pgCtl, ['-D', dataDir, 'stop', '-m', 'fast'], { stdio: 'inherit' });
  if (result.status !== 0) console.log('pg_ctl stop returned a non-zero status (already stopped?)');
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? 'status';
  if (command === 'start') return start();
  if (command === 'ensure') return ensure();
  if (command === 'stop') return stop();
  if (command === 'status') {
    console.log(
      (await canConnect(databaseUrl))
        ? `reachable: ${databaseUrl.replace(/:[^:@/]+@/, ':***@')}`
        : 'not reachable',
    );
    return;
  }
  if (command === 'reset') {
    stop();
    await rm(dataDir, { recursive: true, force: true });
    await start();
    return;
  }
  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
