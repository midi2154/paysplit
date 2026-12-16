import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { config } from '../config.js';

const migrationsFolder = resolve(import.meta.dirname, '../../drizzle');

export async function runMigrations(url = config.databaseUrl): Promise<void> {
  const client = postgres(url, {
    max: 1,
    prepare: false,
    ...(/neon\.tech|sslmode=require/i.test(url) ? { ssl: 'require' as const } : {}),
  });
  try {
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.end({ timeout: 5 });
  }
}

runMigrations()
  .then(() => {
    console.log('Migrations applied.');
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
