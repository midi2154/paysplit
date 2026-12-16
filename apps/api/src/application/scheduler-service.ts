import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import {
  profiles,
  reconciliationRuns,
  salaryPayments,
  transactions,
  users,
} from '../db/schema.js';
import { claimJobs, completeJob, failJob, recoverStuckJobs } from './jobs.js';
import type { TransferService } from './transfer-service.js';
import type { KycService } from './kyc-service.js';
import type { EmailService } from './email-service.js';
import type { ReconciliationService } from './reconciliation-service.js';
import type { SplitService } from './split-service.js';
import type { NotificationService } from './notification-service.js';
import { logger } from '../logger.js';

export class JobRunner {
  constructor(
    private readonly deps: {
      transfers: TransferService;
      kyc: KycService;
      emails: EmailService;
      reconciliation: ReconciliationService;
    },
  ) {}

  async run(limit = 10): Promise<{ processed: number; failed: number }> {
    await recoverStuckJobs();
    const jobs = await claimJobs(limit);
    let processed = 0;
    let failed = 0;
    for (const job of jobs) {
      try {
        switch (job.kind) {
          case 'transfer':
            await this.deps.transfers.processTransfer(String(job.payload.transactionId));
            break;
          case 'reconcile_transfer':
            await this.deps.transfers.reconcile(String(job.payload.transactionId));
            break;
          case 'poll_wallet':
            await this.deps.kyc.refreshSalaryAccount(String(job.payload.userId));
            break;
          case 'email_outbox':
            await this.deps.emails.processOutbox(25);
            break;
          case 'reconcile_ledger':
            await this.deps.reconciliation.run();
            break;
          default:
            logger.warn({ kind: job.kind }, 'unknown job kind');
        }
        await completeJob(job.id);
        processed += 1;
      } catch (error) {
        failed += 1;
        await failJob(job, error);
        logger.error({ err: error, jobId: job.id, kind: job.kind }, 'job failed');
      }
    }
    return { processed, failed };
  }
}

export class SchedulerService {
  constructor(
    private readonly deps: {
      runner: JobRunner;
      splits: SplitService;
      transfers: TransferService;
      emails: EmailService;
      reconciliation: ReconciliationService;
      notifications: NotificationService;
    },
  ) {}

  /** Idempotent tick: safe to call from cron, on cold start, or concurrently. */
  async tick(): Promise<Record<string, number>> {
    const result: Record<string, number> = {};
    const jobs = await this.deps.runner.run(25);
    result.jobsProcessed = jobs.processed;
    result.jobsFailed = jobs.failed;
    result.emails = (await this.deps.emails.processOutbox(50)).sent;

    // (a) confirmed salary with no execution and active rules -> missed auto split
    const missed = await db.execute(sql`
      select sp.id, sp.user_id
      from salary_payments sp
      where sp.status = 'confirmed'
        and sp.confirmed_at < now() - interval '2 minutes'
        and not exists (select 1 from split_executions se where se.salary_payment_id = sp.id)
        and exists (select 1 from split_rules r where r.user_id = sp.user_id and r.status = 'active')
        and exists (
          select 1 from kyc_verifications k
          where k.user_id = sp.user_id and k.status = 'approved'
            and k.created_at = (select max(k2.created_at) from kyc_verifications k2 where k2.user_id = sp.user_id)
        )
      order by sp.confirmed_at
      limit 20
    `);
    let splits = 0;
    for (const row of missed as unknown as Array<{ id: string; user_id: string }>) {
      try {
        const executed = await this.deps.splits.execute({
          userId: row.user_id,
          salaryPaymentId: row.id,
          trigger: 'auto',
        });
        if (executed.execution) splits += 1;
      } catch (error) {
        logger.error({ err: error, paymentId: row.id }, 'scheduler split failed');
      }
    }
    result.missedSplitsRecovered = splits;

    // (b) reconcile non-terminal beneficiary transfers
    const pending = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.type, 'beneficiary_transfer'),
          sql`${transactions.status} in ('pending','unknown','retrying')`,
          sql`${transactions.updatedAt} < now() - interval '45 seconds'`,
        ),
      )
      .orderBy(transactions.updatedAt)
      .limit(15);
    let reconciled = 0;
    for (const row of pending) {
      try {
        await this.deps.transfers.reconcile(row.id);
        reconciled += 1;
      } catch (error) {
        logger.warn({ err: error, transactionId: row.id }, 'transfer reconcile failed');
      }
    }
    result.transfersReconciled = reconciled;

    // (c) upcoming split reminders (deduped per user + cycle)
    result.reminders = await this.sendUpcomingReminders();

    // (d) periodic ledger/provider reconciliation (at most every 6 hours)
    const [lastRun] = await db
      .select({ startedAt: reconciliationRuns.startedAt })
      .from(reconciliationRuns)
      .orderBy(desc(reconciliationRuns.startedAt))
      .limit(1);
    if (!lastRun || Date.now() - lastRun.startedAt.getTime() > 6 * 60 * 60 * 1000) {
      try {
        await this.deps.reconciliation.run();
        result.reconciliationRuns = 1;
      } catch (error) {
        logger.error({ err: error }, 'reconciliation run failed');
      }
    }
    return result;
  }

  private async sendUpcomingReminders(): Promise<number> {
    const rows = await db
      .select({
        userId: profiles.userId,
        expectedDay: profiles.expectedSalaryDay,
        timezone: profiles.timezone,
        email: users.email,
        firstName: users.firstName,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(and(sql`${profiles.expectedSalaryDay} is not null`, isNull(users.disabledAt)));
    let sent = 0;
    for (const row of rows) {
      if (!row.expectedDay) continue;
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: row.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const expectedDay = Math.min(row.expectedDay, daysInMonth);
      if (day !== expectedDay && day !== expectedDay - 1) continue;
      const cycle = `${year}-${String(month).padStart(2, '0')}`;
      const [paidThisCycle] = await db
        .select({ id: salaryPayments.id })
        .from(salaryPayments)
        .where(
          and(
            eq(salaryPayments.userId, row.userId),
            eq(salaryPayments.status, 'confirmed'),
            sql`to_char(${salaryPayments.confirmedAt} at time zone ${row.timezone}, 'YYYY-MM') = ${cycle}`,
          ),
        )
        .limit(1);
      if (paidThisCycle) continue;
      const dateLabel = `${year}-${String(month).padStart(2, '0')}-${String(expectedDay).padStart(2, '0')}`;
      await this.deps.notifications.notify(db, {
        userId: row.userId,
        type: 'upcoming_split',
        title: 'Expected salary date coming up',
        body: `Your expected salary date is ${dateLabel}. This is an estimate; a split only runs after a confirmed salary payment.`,
        link: '/dashboard',
        dedupeKey: `upcoming-split:${row.userId}:${cycle}`,
        email: {
          template: 'upcoming_split',
          data: { date: dateLabel },
          category: 'summaries',
        },
      });
      sent += 1;
    }
    return sent;
  }
}
