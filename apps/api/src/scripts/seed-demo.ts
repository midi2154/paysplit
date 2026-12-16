import { eq } from 'drizzle-orm';
import { db, closeDatabase } from '../db/client.js';
import {
  beneficiaries,
  kycVerifications,
  profiles,
  splitRules,
  users,
  wallets,
} from '../db/schema.js';
import { hashPassword } from '../application/auth-service.js';
import { encryptField, sha256 } from '../application/crypto.js';
import { maskIdentifier } from '../logger.js';
import { audit } from '../application/audit.js';

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@paysplit.test';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo-Passw0rd!2026';

async function main(): Promise<void> {
  const email = DEMO_EMAIL.trim().toLowerCase();
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    console.log(`Demo user ${email} already exists. Skipping destination seed.`);
    await closeDatabase();
    return;
  }

  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      firstName: 'Demo',
      lastName: 'User',
      role: 'user',
      emailVerifiedAt: new Date(),
    })
    .returning();

  await db.insert(profiles).values({
    userId: user!.id,
    country: 'NG',
    phone: '+2348011111111',
    expectedSalaryDay: 25,
    notifyTransactions: true,
    notifySummaries: true,
  });
  await db.insert(kycVerifications).values({
    userId: user!.id,
    provider: 'dojah',
    country: 'NG',
    idType: 'bvn',
    status: 'not_started',
  });

  const savings = await db
    .insert(wallets)
    .values({
      userId: user!.id,
      name: 'Savings',
      category: 'savings',
      targetMinor: 50_000_000n,
      description: 'Monthly savings target',
    })
    .returning();
  const emergency = await db
    .insert(wallets)
    .values({
      userId: user!.id,
      name: 'Emergency fund',
      category: 'emergency',
      targetMinor: 30_000_000n,
    })
    .returning();

  const mother = await db
    .insert(beneficiaries)
    .values({
      userId: user!.id,
      name: 'Mother',
      category: 'family',
      bankCode: '058',
      bankName: 'GTBank',
      accountNumberEnc: encryptField('0123456789'),
      accountNumberHash: sha256('058:0123456789'),
      accountNumberMasked: maskIdentifier('0123456789'),
      accountName: 'DEMO MOTHER',
      narration: 'Family support',
    })
    .returning();
  const brother = await db
    .insert(beneficiaries)
    .values({
      userId: user!.id,
      name: 'Brother',
      category: 'family',
      bankCode: '044',
      bankName: 'Access Bank',
      accountNumberEnc: encryptField('0123456790'),
      accountNumberHash: sha256('044:0123456790'),
      accountNumberMasked: maskIdentifier('0123456790'),
      accountName: 'DEMO BROTHER',
      narration: 'Family support',
    })
    .returning();

  // The brief's example: 10% tithe-style allocation, 100k, 50k, 200k savings (priorities 1-10).
  await db.insert(splitRules).values([
    {
      userId: user!.id,
      name: 'Emergency 10%',
      destinationType: 'wallet',
      walletId: emergency[0]!.id,
      method: 'percentage',
      value: 1000n,
      priority: 1,
      status: 'active',
    },
    {
      userId: user!.id,
      name: 'Mother',
      destinationType: 'beneficiary',
      beneficiaryId: mother[0]!.id,
      method: 'fixed',
      value: 10_000_000n,
      priority: 2,
      status: 'active',
    },
    {
      userId: user!.id,
      name: 'Brother',
      destinationType: 'beneficiary',
      beneficiaryId: brother[0]!.id,
      method: 'fixed',
      value: 5_000_000n,
      priority: 3,
      status: 'active',
    },
    {
      userId: user!.id,
      name: 'Savings',
      destinationType: 'wallet',
      walletId: savings[0]!.id,
      method: 'fixed',
      value: 20_000_000n,
      priority: 4,
      status: 'active',
    },
  ]);

  await audit(db, {
    actorId: user!.id,
    actorRole: 'user',
    action: 'demo.seeded',
    entity: 'user',
    entityId: user!.id,
    meta: { wallets: 2, beneficiaries: 2, rules: 4 },
  });

  console.log('Demo data created.');
  console.log(`  email:    ${email}`);
  console.log(`  password: ${DEMO_PASSWORD}`);
  console.log('  KYC: not started (complete it with the Dojah sandbox to provision the salary account).');
  console.log('  Beneficiaries use demo bank details; verify the transfer sandbox behaviour before recording.');
  await closeDatabase();
}

main().catch(async (error) => {
  console.error(error);
  await closeDatabase().catch(() => undefined);
  process.exit(1);
});
