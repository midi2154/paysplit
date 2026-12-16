import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Database, DbExecutor } from '../db/client.js';
import { db } from '../db/client.js';
import {
  emailVerificationTokens,
  kycVerifications,
  passwordResetTokens,
  profiles,
  sessions,
  users,
} from '../db/schema.js';
import { config } from '../config.js';
import { logger, maskEmail } from '../logger.js';
import { randomToken, sha256 } from './crypto.js';
import { audit } from './audit.js';
import { Errors } from './errors.js';
import type { EmailService } from './email-service.js';
import type { NotificationService } from './notification-service.js';

const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;

export interface SessionBundle {
  token: string;
  csrfToken: string;
  sessionId: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  session: SessionRow;
  user: UserRow;
}

let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = argonHash('paysplit-dummy-password-9Xq!', ARGON_OPTIONS);
  }
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  return argonHash(password, ARGON_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argonVerify(hash, password);
  } catch {
    return false;
  }
}

export class AuthService {
  constructor(
    private readonly deps: {
      emails: EmailService;
      notifications?: NotificationService;
      executor?: Database;
    },
  ) {}

  private get executor(): Database {
    return this.deps.executor ?? db;
  }

  async register(input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<{ created: boolean }> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);

    return this.executor.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          email,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          role: 'user',
        })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });

      if (inserted.length === 0) {
        // Never reveal whether an address is registered. If it is unverified, quietly
        // send a fresh verification link so the real owner can still finish signup.
        const [existing] = await tx
          .select({ id: users.id, email: users.email, emailVerifiedAt: users.emailVerifiedAt, firstName: users.firstName })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (existing && !existing.emailVerifiedAt) {
          await this.issueVerification(tx, existing.id, existing.email, existing.firstName);
        }
        logger.info({ email: maskEmail(email) }, 'registration attempt for existing email');
        return { created: false };
      }

      const userId = inserted[0]!.id;
      await tx.insert(profiles).values({ userId });
      await tx.insert(kycVerifications).values({ userId, provider: 'dojah', status: 'not_started' });
      await this.issueVerification(tx, userId, email, input.firstName.trim());
      await audit(tx, {
        actorId: userId,
        actorRole: 'user',
        action: 'auth.register',
        entity: 'user',
        entityId: userId,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
      });
      return { created: true };
    });
  }

  private async issueVerification(
    tx: DbExecutor,
    userId: string,
    email: string,
    firstName: string,
  ): Promise<void> {
    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await tx.insert(emailVerificationTokens).values({
      userId,
      tokenHash: sha256(token),
      expiresAt,
    });
    await this.deps.emails.enqueue(tx, {
      to: email,
      template: 'verify_email',
      data: { token, firstName },
      dedupeKey: `verify-email:${userId}:${token.slice(0, 12)}`,
    });
  }

  async verifyEmail(token: string, ip?: string | null, userAgent?: string | null): Promise<UserRow> {
    const tokenHash = sha256(token);
    return this.executor.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.tokenHash, tokenHash),
            isNull(emailVerificationTokens.consumedAt),
            gt(emailVerificationTokens.expiresAt, new Date()),
          ),
        )
        .limit(1)
        .for('update');
      if (!row) throw Errors.validation('This verification link is invalid or has expired');

      await tx
        .update(emailVerificationTokens)
        .set({ consumedAt: new Date() })
        .where(eq(emailVerificationTokens.userId, row.userId));
      const [user] = await tx
        .update(users)
        .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, row.userId))
        .returning();
      if (!user) throw Errors.notFound('User');
      await audit(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: 'auth.email_verified',
        entity: 'user',
        entityId: user.id,
        ip: ip ?? null,
        userAgent: userAgent ?? null,
      });
      if (this.deps.notifications) {
        await this.deps.notifications.notify(tx, {
          userId: user.id,
          type: 'verification',
          title: 'Email verified',
          body: 'Your email is verified. Continue onboarding to unlock salary splitting.',
          link: '/onboarding',
          dedupeKey: `email-verified:${user.id}`,
        });
      }
      return user;
    });
  }

  async resendVerification(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    await this.executor.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.email, normalized))
        .limit(1);
      if (user && !user.emailVerifiedAt) {
        await this.issueVerification(tx, user.id, user.email, user.firstName);
        await audit(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: 'auth.verification_resent',
          entity: 'user',
          entityId: user.id,
        });
      }
    });
  }

  async login(input: {
    email: string;
    password: string;
    ip?: string | null;
    userAgent?: string | null;
    existingToken?: string | null;
  }): Promise<{ user: UserRow; session: SessionBundle; newDevice: boolean }> {
    const email = input.email.trim().toLowerCase();
    const [user] = await this.executor.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user) {
      // Constant-ish work to reduce account enumeration through timing.
      await verifyPassword(await getDummyHash(), input.password);
      throw Errors.invalidCredentials();
    }
    const valid = await verifyPassword(user.passwordHash, input.password);
    if (!valid) {
      await audit(this.executor, {
        actorId: null,
        action: 'auth.login_failed',
        entity: 'user',
        entityId: user.id,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        meta: { emailHash: sha256(email).slice(0, 16) },
      });
      throw Errors.invalidCredentials();
    }
    if (user.disabledAt) throw Errors.forbidden('This account is disabled');

    const newDevice =
      Boolean(user.lastLoginAt) &&
      (user.lastLoginIp !== (input.ip ?? null) || user.lastLoginUa !== (input.userAgent ?? null));

    const session = await this.createSession(user.id, input.ip, input.userAgent);
    if (input.existingToken) await this.revokeSession(input.existingToken);

    await this.executor
      .update(users)
      .set({
        lastLoginAt: new Date(),
        lastLoginIp: input.ip ?? null,
        lastLoginUa: input.userAgent ?? null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await audit(this.executor, {
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.login',
      entity: 'user',
      entityId: user.id,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
      meta: { newDevice },
    });

    if (newDevice && this.deps.notifications) {
      const dedupe = `security:new-login:${user.id}:${sha256(
        `${input.ip ?? ''}|${input.userAgent ?? ''}`,
      ).slice(0, 12)}`;
      await this.deps.notifications.notify(this.executor, {
        userId: user.id,
        type: 'security',
        title: 'New sign-in',
        body: 'We noticed a sign-in from a new device or location.',
        link: '/settings',
        dedupeKey: dedupe,
        email: {
          template: 'new_login',
          data: {
            time: new Date().toISOString(),
            device: (input.userAgent ?? 'Unknown device').slice(0, 120),
          },
        },
      });
    }

    return { user, session, newDevice };
  }

  async createSession(
    userId: string,
    ip?: string | null,
    userAgent?: string | null,
  ): Promise<SessionBundle> {
    const token = randomToken(32);
    const csrfToken = randomToken(24);
    const expiresAt = new Date(Date.now() + config.sessionTtlHours * 60 * 60 * 1000);
    const [row] = await this.executor
      .insert(sessions)
      .values({
        userId,
        tokenHash: sha256(token),
        csrfHash: sha256(csrfToken),
        expiresAt,
        ip: ip ?? null,
        userAgent: userAgent ?? null,
      })
      .returning({ id: sessions.id });
    return { token, csrfToken, sessionId: row!.id, expiresAt };
  }

  async authenticate(token: string | null | undefined): Promise<AuthenticatedSession | null> {
    if (!token) return null;
    const [row] = await this.executor
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, sha256(token)),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date()),
          isNull(users.disabledAt),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async revokeSession(token: string): Promise<void> {
    await this.executor
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, sha256(token)));
  }

  async revokeUserSessions(userId: string, exceptToken?: string | null): Promise<void> {
    const exceptHash = exceptToken ? sha256(exceptToken) : null;
    const condition = exceptHash
      ? and(eq(sessions.userId, userId), isNull(sessions.revokedAt), sql`${sessions.tokenHash} <> ${exceptHash}`)
      : and(eq(sessions.userId, userId), isNull(sessions.revokedAt));
    await this.executor.update(sessions).set({ revokedAt: new Date() }).where(condition);
  }

  async forgotPassword(email: string, ip?: string | null): Promise<void> {
    const normalized = email.trim().toLowerCase();
    await this.executor.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.email, normalized)).limit(1);
      if (!user) return;
      const token = randomToken(32);
      await tx.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        requestedIp: ip ?? null,
      });
      await this.deps.emails.enqueue(tx, {
        to: user.email,
        template: 'password_reset',
        data: { token },
        dedupeKey: `password-reset:${user.id}:${token.slice(0, 12)}`,
      });
      await audit(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: 'auth.password_reset_requested',
        entity: 'user',
        entityId: user.id,
        ip: ip ?? null,
      });
    });
  }

  async resetPassword(token: string, password: string, ip?: string | null): Promise<void> {
    const tokenHash = sha256(token);
    const passwordHash = await hashPassword(password);
    await this.executor.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.consumedAt),
            gt(passwordResetTokens.expiresAt, new Date()),
          ),
        )
        .limit(1)
        .for('update');
      if (!row) throw Errors.validation('This reset link is invalid or has expired');

      await tx
        .update(passwordResetTokens)
        .set({ consumedAt: new Date() })
        .where(eq(passwordResetTokens.userId, row.userId));
      const [user] = await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, row.userId))
        .returning();
      if (!user) throw Errors.notFound('User');
      await tx
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt)));
      await audit(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: 'auth.password_reset',
        entity: 'user',
        entityId: user.id,
        ip: ip ?? null,
      });
      await this.deps.emails.enqueue(tx, {
        to: user.email,
        template: 'password_changed',
        data: {},
        dedupeKey: `password-changed:${user.id}:${Date.now()}`,
      });
    });
  }

  async changePassword(input: {
    userId: string;
    currentPassword: string;
    password: string;
    currentToken?: string | null;
    ip?: string | null;
  }): Promise<void> {
    const [user] = await this.executor.select().from(users).where(eq(users.id, input.userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    const valid = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!valid) throw Errors.validation('Current password is incorrect');
    const passwordHash = await hashPassword(input.password);
    await this.executor.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, input.userId));
      await audit(tx, {
        actorId: input.userId,
        actorRole: user.role,
        action: 'auth.password_changed',
        entity: 'user',
        entityId: input.userId,
        ip: input.ip ?? null,
      });
      await this.deps.emails.enqueue(tx, {
        to: user.email,
        template: 'password_changed',
        data: {},
        dedupeKey: `password-changed:${input.userId}:${Date.now()}`,
      });
    });
    await this.revokeUserSessions(input.userId, input.currentToken);
  }
}
