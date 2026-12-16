import { and, desc, eq, sql } from 'drizzle-orm';
import type { KycStatus } from '@paysplit/shared';
import type { Database } from '../db/client.js';
import { db } from '../db/client.js';
import {
  kycVerifications,
  profiles,
  salaryAccounts,
  users,
} from '../db/schema.js';
import type { PaymentProvider } from '../ports/payment-provider.js';
import type { VerificationProvider } from '../ports/verification-provider.js';
import { ProviderError } from '../ports/provider-errors.js';
import { audit } from './audit.js';
import { decryptField, encryptField } from './crypto.js';
import { Errors } from './errors.js';
import type { EmailService } from './email-service.js';
import type { NotificationService } from './notification-service.js';
import { enqueueJob } from './jobs.js';
import { logger, maskIdentifier } from '../logger.js';

const NEXT_STEPS: Record<KycStatus, string | null> = {
  not_started: 'Start identity verification',
  in_progress: 'Finish the selfie and identity check',
  pending_review: 'We are checking your verification — no action needed right now',
  action_required: 'Retry the verification or correct the details',
  approved: null,
  rejected: 'Review the reason and try again',
  reverification_required: 'Verify your identity again',
};

export interface KycView {
  id: string | null;
  provider: string;
  country: string | null;
  idType: 'bvn' | 'nin' | null;
  status: KycStatus;
  maskedIdentifier: string | null;
  failureReason: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  nextStep: string | null;
}

function providerRefFor(userId: string): string {
  return `psu-${userId.replace(/-/g, '')}`;
}

export class KycService {
  constructor(
    private readonly deps: {
      payments: PaymentProvider;
      verification: VerificationProvider;
      emails: EmailService;
      notifications: NotificationService;
      executor?: Database;
    },
  ) {}

  private get executor(): Database {
    return this.deps.executor ?? db;
  }

  async get(userId: string): Promise<KycView & { salaryAccountId: string | null }> {
    const [row] = await this.executor
      .select()
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, userId))
      .orderBy(desc(kycVerifications.createdAt))
      .limit(1);
    const [account] = await this.executor
      .select({ id: salaryAccounts.id })
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    if (!row) {
      return {
        id: null,
        provider: 'dojah',
        country: null,
        idType: null,
        status: 'not_started',
        maskedIdentifier: null,
        failureReason: null,
        submittedAt: null,
        completedAt: null,
        nextStep: NEXT_STEPS.not_started,
        salaryAccountId: account?.id ?? null,
      };
    }
    const status = row.status as KycStatus;
    return {
      id: row.id,
      provider: row.provider,
      country: row.country,
      idType: row.idType as 'bvn' | 'nin' | null,
      status,
      maskedIdentifier: row.maskedIdentifier,
      failureReason: row.failureReason,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
      nextStep: NEXT_STEPS[status] ?? null,
      salaryAccountId: account?.id ?? null,
    };
  }

  async submit(input: {
    userId: string;
    country: string;
    idType: 'bvn' | 'nin';
    idNumber: string;
    selfieImage: string;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<KycView> {
    if (input.country.toUpperCase() !== 'NG') throw Errors.unsupportedRegion(input.country);

    const [user] = await this.executor.select().from(users).where(eq(users.id, input.userId)).limit(1);
    if (!user) throw Errors.notFound('User');
    if (!user.emailVerifiedAt) throw Errors.emailNotVerified();

    const [profile] = await this.executor
      .select()
      .from(profiles)
      .where(eq(profiles.userId, input.userId))
      .limit(1);
    if (!profile?.country) throw Errors.validation('Set your country and phone number first');

    const latest = await this.executor
      .select()
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, input.userId))
      .orderBy(desc(kycVerifications.createdAt))
      .limit(1);
    if (latest[0]?.status === 'approved') {
      return this.get(input.userId);
    }

    const masked = maskIdentifier(input.idNumber);
    const encrypted = encryptField(input.idNumber);

    // Create the in-progress row under a per-user advisory lock so double submits do not race.
    const kycId = await this.executor.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`kyc:${input.userId}`}))`);
      const [row] = await tx
        .insert(kycVerifications)
        .values({
          userId: input.userId,
          provider: 'dojah',
          country: input.country.toUpperCase(),
          idType: input.idType,
          status: 'in_progress',
          maskedIdentifier: masked,
          identifierEnc: encrypted,
          submittedAt: new Date(),
        })
        .returning({ id: kycVerifications.id });
      await audit(tx, {
        actorId: input.userId,
        actorRole: user.role,
        action: 'kyc.submitted',
        entity: 'kyc_verification',
        entityId: row!.id,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        meta: { idType: input.idType, maskedIdentifier: masked },
      });
      return row!.id;
    });

    let result;
    try {
      result = await this.deps.verification.verifyIdentity({
        country: input.country.toUpperCase(),
        idType: input.idType,
        idNumber: input.idNumber,
        selfieImageBase64: input.selfieImage,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    } catch (error) {
      const message =
        error instanceof ProviderError && error.code === 'unsupported_region'
          ? Errors.unsupportedRegion(input.country)
          : Errors.providerUnavailable('Identity verification is temporarily unavailable');
      await this.finishKyc(kycId, {
        status: 'pending_review',
        failureReason: 'The verification provider did not respond. Please retry.',
      });
      throw message;
    }

    await this.finishKyc(kycId, {
      status: result.status,
      providerRef: result.providerRef,
      selfieConfidenceBps: result.selfieConfidenceBps,
      livenessPassed: result.livenessPassed,
      failureReason: result.failureReason,
    });

    if (result.status === 'approved') {
      // Keep the encrypted identifier only until the provider account exists.
      try {
        await this.provisionSalaryAccount(input.userId);
      } catch (error) {
        logger.warn({ err: error, userId: input.userId }, 'salary account provisioning deferred');
      }
    }

    await this.executor.transaction(async (tx) => {
      if (result.status === 'approved') {
        await this.deps.notifications.notify(tx, {
          userId: input.userId,
          type: 'verification',
          title: 'Identity verified',
          body: 'Your identity is approved. We are preparing your dedicated salary account.',
          link: '/dashboard',
          dedupeKey: `kyc-approved:${kycId}`,
          email: { template: 'kyc_approved', data: {} },
        });
      } else if (result.status === 'rejected') {
        await this.deps.notifications.notify(tx, {
          userId: input.userId,
          type: 'verification',
          title: 'Verification not approved',
          body: result.failureReason ?? 'Your verification was not approved.',
          link: '/onboarding/kyc',
          dedupeKey: `kyc-rejected:${kycId}`,
          email: {
            template: 'kyc_rejected',
            data: { reason: result.failureReason ?? '' },
          },
        });
      } else {
        await this.deps.notifications.notify(tx, {
          userId: input.userId,
          type: 'verification',
          title: 'Verification needs attention',
          body: result.failureReason ?? 'Please retry your verification.',
          link: '/onboarding/kyc',
          dedupeKey: `kyc-action:${kycId}`,
          email: {
            template: 'kyc_action_required',
            data: { reason: result.failureReason ?? '' },
          },
        });
      }
    });

    return this.get(input.userId);
  }

  private async finishKyc(
    kycId: string,
    update: {
      status: KycStatus;
      providerRef?: string;
      selfieConfidenceBps?: number | null;
      livenessPassed?: boolean | null;
      failureReason?: string | null;
    },
  ): Promise<void> {
    const terminal = update.status === 'approved' || update.status === 'rejected';
    await this.executor
      .update(kycVerifications)
      .set({
        status: update.status,
        providerRef: update.providerRef,
        selfieConfidenceBps: update.selfieConfidenceBps ?? null,
        livenessPassed: update.livenessPassed ?? null,
        failureReason: update.failureReason ?? null,
        completedAt: terminal ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(kycVerifications.id, kycId));
  }

  async provisionSalaryAccount(userId: string): Promise<void> {
    const [user] = await this.executor.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw Errors.notFound('User');

    const [kyc] = await this.executor
      .select()
      .from(kycVerifications)
      .where(eq(kycVerifications.userId, userId))
      .orderBy(desc(kycVerifications.createdAt))
      .limit(1);
    if (!kyc || kyc.status !== 'approved') throw Errors.kycRequired();

    const [existing] = await this.executor
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    if (existing?.status === 'active') return;

    const reference = existing?.providerRef ?? providerRefFor(userId);
    if (!existing) {
      await this.executor
        .insert(salaryAccounts)
        .values({ userId, provider: this.deps.payments.name, providerRef: reference, status: 'pending' })
        .onConflictDoNothing({ target: salaryAccounts.userId });
    }
    if (!kyc.identifierEnc) {
      logger.warn({ userId }, 'identifier was wiped before salary account provisioning');
      await this.markAccountFailed(reference, 'Identity details must be re-entered to provision the account');
      return;
    }

    let idNumber: string;
    try {
      idNumber = decryptField(kyc.identifierEnc);
    } catch {
      await this.markAccountFailed(reference, 'Stored identity could not be read; re-run verification');
      return;
    }

    try {
      const account = await this.deps.payments.createCollectionAccount({
        reference,
        externalId: userId,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`.trim(),
        idType: (kyc.idType ?? 'bvn') as 'bvn' | 'nin',
        idNumber,
      });
      await this.applyAccountDetails(userId, reference, account);
    } catch (error) {
      if (error instanceof ProviderError && error.kind === 'http') {
        if (error.code === 'duplicate_reference') {
          const account = await this.deps.payments.getCollectionAccount(reference);
          if (account) {
            await this.applyAccountDetails(userId, reference, account);
            return;
          }
        }
        const friendly =
          error.code === 'identity_required'
            ? 'The payment provider needs your BVN or NIN to reserve an account'
            : error.code === 'no_gateway_available'
              ? 'The payment provider has no gateway available for this currency right now'
              : error.code === 'gateway_refused'
                ? 'The payment provider could not reserve an account for these identity details'
                : 'The payment provider could not create your collection account';
        await this.markAccountFailed(reference, friendly);
        return;
      }
      if (error instanceof ProviderError && error.kind === 'network') {
        await this.executor
          .update(salaryAccounts)
          .set({ status: 'pending', failureReason: 'Awaiting provider response', updatedAt: new Date() })
          .where(eq(salaryAccounts.providerRef, reference));
        await enqueueJob(this.executor, {
          kind: 'poll_wallet',
          payload: { userId, reference },
          dedupeKey: `poll-wallet:${reference}:${Math.floor(Date.now() / 30_000)}`,
          runAt: new Date(Date.now() + 30_000),
        });
        return;
      }
      if (error instanceof ProviderError && error.kind === 'configuration') {
        await this.markAccountFailed(reference, 'The payment provider is not configured');
        return;
      }
      throw error;
    }
  }

  private async applyAccountDetails(
    userId: string,
    reference: string,
    account: Awaited<ReturnType<PaymentProvider['createCollectionAccount']>>,
  ): Promise<void> {
    await this.executor.transaction(async (tx) => {
      await tx
        .update(salaryAccounts)
        .set({
          status: account.status,
          bankCode: account.bankCode,
          bankName: account.bankName,
          accountNumberEnc: account.accountNumber ? encryptField(account.accountNumber) : null,
          accountNumberMasked: account.accountNumber
            ? maskIdentifier(account.accountNumber)
            : null,
          accountName: account.accountName,
          failureReason: account.failureReason,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(salaryAccounts.userId, userId));

      if (account.status === 'active') {
        // The raw identifier is no longer needed once the provider has the account.
        await tx
          .update(kycVerifications)
          .set({ identifierEnc: null, updatedAt: new Date() })
          .where(and(eq(kycVerifications.userId, userId), eq(kycVerifications.status, 'approved')));
        await audit(tx, {
          actorId: userId,
          actorRole: 'user',
          action: 'salary_account.provisioned',
          entity: 'salary_account',
          entityId: reference,
          meta: { bankName: account.bankName, masked: maskIdentifier(account.accountNumber ?? '') },
        });
        // Bank details are already encrypted by applyAccountDetails above.
        await this.deps.notifications.notify(tx, {
          userId,
          type: 'verification',
          title: 'Your salary account is ready',
          body: 'Your dedicated salary collection account has been created.',
          link: '/settings/salary-account',
          dedupeKey: `salary-account-ready:${userId}`,
        });
      } else if (account.status === 'pending') {
        await enqueueJob(tx, {
          kind: 'poll_wallet',
          payload: { userId, reference },
          dedupeKey: `poll-wallet:${reference}:${Math.floor(Date.now() / 30_000)}`,
          runAt: new Date(Date.now() + 20_000),
        });
      }
    });
  }

  private async markAccountFailed(reference: string, reason: string): Promise<void> {
    await this.executor
      .update(salaryAccounts)
      .set({ status: 'failed', failureReason: reason, updatedAt: new Date(), lastSyncedAt: new Date() })
      .where(eq(salaryAccounts.providerRef, reference));
  }

  async refreshSalaryAccount(userId: string): Promise<void> {
    const [account] = await this.executor
      .select()
      .from(salaryAccounts)
      .where(eq(salaryAccounts.userId, userId))
      .limit(1);
    if (!account || account.status === 'active') return;
    const latest = await this.deps.payments.getCollectionAccount(account.providerRef);
    if (!latest) return;
    await this.applyAccountDetails(userId, account.providerRef, latest);
  }
}
