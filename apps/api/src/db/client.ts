import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from '../config.js';
import { schema } from './schema.js';

const needsSsl = /neon\.tech|sslmode=require/i.test(config.databaseUrl);

export const sqlClient = postgres(config.databaseUrl, {
  max: config.databasePoolMax,
  ...(needsSsl ? { ssl: 'require' as const } : {}),
  idle_timeout: 30,
  connect_timeout: 15,
  prepare: false,
  onnotice: () => undefined,
  connection: { application_name: 'paysplit-api' },
});

export const db = drizzle(sqlClient, { schema });

export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** Either the pool or an open transaction — repositories accept both. */
export type DbExecutor = Database | Transaction;

export async function closeDatabase(): Promise<void> {
  await sqlClient.end({ timeout: 5 });
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await sqlClient`select 1`;
    return true;
  } catch {
    return false;
  }
}
