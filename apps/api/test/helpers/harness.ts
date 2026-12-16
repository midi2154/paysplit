import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { Mailer, MailMessage } from '../../src/ports/mailer.js';
import type { IdentityVerificationInput, IdentityVerificationResult, VerificationProvider } from '../../src/ports/verification-provider.js';
import { buildApp } from '../../src/server.js';
import type { Container } from '../../src/container.js';
import { FakePaymentProvider } from './fake-payment-provider.js';
import { db, sqlClient } from '../../src/db/client.js';
import {
  emailOutbox,
  kycVerifications,
  profiles,
  salaryAccounts,
  users,
} from '../../src/db/schema.js';
import { hashPassword } from '../../src/application/auth-service.js';
import { encryptField } from '../../src/application/crypto.js';
import { maskIdentifier } from '../../src/logger.js';
import type { SessionBundle } from '../../src/application/auth-service.js';

export class MemoryMailer implements Mailer {
  readonly kind = 'memory' as const;
  messages: MailMessage[] = [];
  async send(message: MailMessage): Promise<void> {
    this.messages.push(message);
  }
}

export class FakeVerificationProvider implements VerificationProvider {
  readonly name = 'dojah-fake';
  readonly country = 'NG';
  mode: 'approved' | 'rejected' | 'pending_review' | 'action_required' = 'approved';
  lastInput: IdentityVerificationInput | null = null;

  async verifyIdentity(input: IdentityVerificationInput): Promise<IdentityVerificationResult> {
    this.lastInput = input;
    if (input.country.toUpperCase() !== 'NG') {
      return {
        status: 'action_required',
        providerRef: 'fake-unsupported',
        maskedIdentifier: maskIdentifier(input.idNumber),
        selfieConfidenceBps: null,
        livenessPassed: null,
        identityName: null,
        failureReason: 'unsupported_region',
      };
    }
    return {
      status: this.mode,
      providerRef: `fake-${input.idType}-${randomUUID().slice(0, 8)}`,
      maskedIdentifier: maskIdentifier(input.idNumber),
      selfieConfidenceBps: 9980,
      livenessPassed: this.mode === 'approved',
      identityName: 'ADA OBI',
      failureReason: this.mode === 'approved' ? null : 'Simulated verification outcome',
    };
  }
}

export interface Harness {
  app: FastifyInstance;
  container: Container;
  payments: FakePaymentProvider;
  verification: FakeVerificationProvider;
  mailer: MemoryMailer;
}

export async function createHarness(): Promise<Harness> {
  const payments = new FakePaymentProvider();
  const verification = new FakeVerificationProvider();
  const mailer = new MemoryMailer();
  const { app, container } = await buildApp({
    overrides: { payments, verification, mailer },
  });
  await app.ready();
  return { app, container, payments, verification, mailer };
}

export async function resetDatabase(): Promise<void> {
  const tables = await sqlClient`
    select tablename from pg_tables
    where schemaname = 'public' and tablename not like '__drizzle%'
  `;
  if (tables.length > 0) {
    const list = tables.map((row) => `"${row.tablename}"`).join(', ');
    await sqlClient.unsafe(`truncate table ${list} restart identity cascade`);
  }
}

export function authHeaders(session: SessionBundle): Record<string, string> {
  return {
    cookie: `ps_session=${session.token}; ps_csrf=${session.csrfToken}`,
    'x-csrf-token': session.csrfToken,
  };
}

export interface SeededUser {
  userId: string;
  email: string;
  password: string;
  session: SessionBundle;
  headers: Record<string, string>;
}

export async function seedUser(
  harness: Harness,
  options: {
    email?: string;
    password?: string;
    role?: 'user' | 'admin';
    emailVerified?: boolean;
    kyc?: 'approved' | 'not_started' | 'rejected' | 'pending_review';
    withAccount?: boolean;
    firstName?: string;
    lastName?: string;
  } = {},
): Promise<SeededUser> {
  const email = options.email ?? `user-${randomUUID().slice(0, 8)}@example.com`;
  const password = options.password ?? 'Test-Password-2026!';
  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      firstName: options.firstName ?? 'Ada',
      lastName: options.lastName ?? 'Obi',
      role: options.role ?? 'user',
      emailVerifiedAt: options.emailVerified === false ? null : new Date(),
    })
    .returning();
  await db.insert(profiles).values({
    userId: user!.id,
    country: 'NG',
    phone: '+2348012345678',
    expectedSalaryDay: 25,
  });
  const kycStatus = options.kyc ?? 'approved';
  await db.insert(kycVerifications).values({
    userId: user!.id,
    provider: 'dojah',
    country: 'NG',
    idType: 'bvn',
    status: kycStatus,
    providerRef: `seed-${user!.id}`,
    maskedIdentifier: '********222',
    identifierEnc: kycStatus === 'approved' ? encryptField('22222222222') : null,
    livenessPassed: kycStatus === 'approved',
    selfieConfidenceBps: kycStatus === 'approved' ? 9980 : null,
    submittedAt: new Date(),
    completedAt: kycStatus === 'approved' || kycStatus === 'rejected' ? new Date() : null,
  });
  if (kycStatus === 'approved' && options.withAccount !== false && (options.role ?? 'user') === 'user') {
    await harness.container.kyc.provisionSalaryAccount(user!.id);
  }
  const session = await harness.container.auth.createSession(user!.id, '127.0.0.1', 'vitest');
  return {
    userId: user!.id,
    email,
    password,
    session,
    headers: authHeaders(session),
  };
}

export async function seedSalaryAccount(harness: Harness, userId: string): Promise<void> {
  const [account] = await db
    .select()
    .from(salaryAccounts)
    .where(eq(salaryAccounts.userId, userId))
    .limit(1);
  if (account?.status === 'active') return;
  await harness.container.kyc.provisionSalaryAccount(userId);
}

export async function latestEmail(to: string): Promise<{ html: string; text: string; subject: string }> {
  const [row] = await db
    .select()
    .from(emailOutbox)
    .where(eq(emailOutbox.toEmail, to))
    .orderBy(desc(emailOutbox.createdAt))
    .limit(1);
  if (!row) throw new Error(`No email queued for ${to}`);
  return { html: row.html, text: row.text, subject: row.subject };
}

export async function verificationTokenFor(email: string): Promise<string> {
  const emailRow = await latestEmail(email);
  const match = /verify-email\?token=([A-Za-z0-9_-]+)/.exec(emailRow.html);
  if (!match) throw new Error('Verification token not found in email');
  return match[1]!;
}

export function parseCookies(setCookie: string | string[] | undefined): Record<string, string> {
  const headers = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const cookies: Record<string, string> = {};
  for (const header of headers) {
    const first = header.split(';')[0]!;
    const index = first.indexOf('=');
    if (index > 0) cookies[first.slice(0, index)] = first.slice(index + 1);
  }
  return cookies;
}

export function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

export async function kycApprovedCount(userId: string): Promise<number> {
  const rows = await db
    .select({ id: kycVerifications.id })
    .from(kycVerifications)
    .where(and(eq(kycVerifications.userId, userId), eq(kycVerifications.status, 'approved')));
  return rows.length;
}
