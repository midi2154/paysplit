import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildApp } from '../server.js';
import { closeDatabase } from '../db/client.js';

async function main(): Promise<void> {
  const { app } = await buildApp();
  await app.ready();
  const spec = (app as any).swagger() as Record<string, unknown>;
  const repoRoot = resolve(import.meta.dirname, '../../../..');
  await mkdir(resolve(repoRoot, 'docs'), { recursive: true });
  const target = resolve(repoRoot, 'docs/openapi.json');
  await writeFile(target, `${JSON.stringify(spec, null, 2)}\n`, 'utf8');
  console.log(`OpenAPI spec written to ${target}`);
  await app.close();
  await closeDatabase();
}

main().catch(async (error) => {
  console.error(error);
  await closeDatabase().catch(() => undefined);
  process.exit(1);
});
