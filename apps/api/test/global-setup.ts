import { resolve } from 'node:path';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:55432/paysplit_test';

export default async function globalSetup(): Promise<void> {
  const url = new URL(TEST_DATABASE_URL);
  const databaseName = url.pathname.replace(/^\//, '');
  const adminUrl = new URL(TEST_DATABASE_URL);
  adminUrl.pathname = '/postgres';
  const admin = postgres(adminUrl.toString(), { max: 1, prepare: false });
  try {
    const exists = await admin`select 1 from pg_database where datname = ${databaseName}`;
    if (exists.length === 0) await admin.unsafe(`create database ${databaseName}`);
  } finally {
    await admin.end({ timeout: 2 }).catch(() => undefined);
  }

  const client = postgres(TEST_DATABASE_URL, { max: 1, prepare: false });
  try {
    await migrate(drizzle(client), {
      migrationsFolder: resolve(import.meta.dirname, '../drizzle'),
    });
    const tables = await client`
      select tablename from pg_tables
      where schemaname = 'public' and tablename not like '__drizzle%'
    `;
    if (tables.length > 0) {
      const list = tables.map((row) => `"${row.tablename}"`).join(', ');
      await client.unsafe(`truncate table ${list} restart identity cascade`);
    }
  } finally {
    await client.end({ timeout: 2 }).catch(() => undefined);
  }
}
