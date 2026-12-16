import { eq } from 'drizzle-orm';
import { db, closeDatabase } from '../db/client.js';
import { profiles, users } from '../db/schema.js';
import { config } from '../config.js';
import { hashPassword } from '../application/auth-service.js';
import { audit } from '../application/audit.js';
import { maskEmail } from '../logger.js';

async function main(): Promise<void> {
  const email = (config.adminSeedEmail ?? process.env.ADMIN_SEED_EMAIL)?.trim().toLowerCase();
  const password = config.adminSeedPassword ?? process.env.ADMIN_SEED_PASSWORD;
  if (!email || !password) {
    console.error(
      'Set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in the environment (never commit them).',
    );
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('ADMIN_SEED_PASSWORD must be at least 12 characters.');
    process.exit(1);
  }
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    if (existing.role !== 'admin') {
      await db.update(users).set({ role: 'admin', updatedAt: new Date() }).where(eq(users.id, existing.id));
      console.log(`Promoted existing user ${maskEmail(email)} to admin (password unchanged).`);
    } else {
      console.log(`Admin ${maskEmail(email)} already exists (password unchanged).`);
    }
    if (process.env.ADMIN_SEED_RESET === '1') {
      await db
        .update(users)
        .set({ passwordHash: await hashPassword(password), emailVerifiedAt: existing.emailVerifiedAt ?? new Date(), updatedAt: new Date() })
        .where(eq(users.id, existing.id));
      console.log('Admin password reset from ADMIN_SEED_PASSWORD.');
    }
  } else {
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash: await hashPassword(password),
        firstName: 'PaySplit',
        lastName: 'Admin',
        role: 'admin',
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });
    await db.insert(profiles).values({ userId: created!.id, country: 'NG' }).onConflictDoNothing();
    await audit(db, {
      actorId: created!.id,
      actorRole: 'admin',
      action: 'admin.seeded',
      entity: 'user',
      entityId: created!.id,
      meta: { email: maskEmail(email) },
    });
    console.log(`Admin created: ${maskEmail(email)}. Sign in at /admin/login.`);
  }
  await closeDatabase();
}

main().catch(async (error) => {
  console.error(error);
  await closeDatabase().catch(() => undefined);
  process.exit(1);
});
