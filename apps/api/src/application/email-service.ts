import type { DbExecutor } from '../db/client.js';
import { emailOutbox } from '../db/schema.js';
import type { Mailer } from '../ports/mailer.js';
import { renderTemplate } from './email-templates.js';

export interface EnqueueEmailInput {
  to: string;
  template: string;
  data: Record<string, string | number | bigint | null | undefined>;
  dedupeKey: string;
}

export class EmailService {
  constructor(private readonly mailer: Mailer) {}

  /** Render and enqueue inside the caller's transaction. Deduped by dedupeKey. */
  async enqueue(executor: DbExecutor, input: EnqueueEmailInput): Promise<void> {
    const rendered = renderTemplate(input.template, input.data);
    await executor
      .insert(emailOutbox)
      .values({
        toEmail: input.to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        template: input.template,
        dedupeKey: input.dedupeKey,
      })
      .onConflictDoNothing({ target: emailOutbox.dedupeKey });
  }

  /**
   * Claim a batch of due emails with SKIP LOCKED, send them, and record the outcome.
   * Claiming bumps attempts and pushes next_attempt_at forward, so two workers cannot
   * send the same message and a crash does not lose it forever.
   */
  async processOutbox(limit = 25): Promise<{ sent: number; failed: number }> {
    const { sqlClient } = await import('../db/client.js');
    const claimed = await sqlClient`
      update email_outbox
      set attempts = attempts + 1, next_attempt_at = now() + interval '5 minutes'
      where id in (
        select id from email_outbox
        where status = 'queued' and next_attempt_at <= now()
        order by next_attempt_at
        limit ${limit}
        for update skip locked
      )
      returning id, to_email, subject, html, text, attempts
    `;
    let sent = 0;
    let failed = 0;
    for (const row of claimed as unknown as Array<{
      id: string;
      to_email: string;
      subject: string;
      html: string;
      text: string;
      attempts: number;
    }>) {
      try {
        await this.mailer.send({
          to: row.to_email,
          subject: row.subject,
          html: row.html,
          text: row.text,
        });
        await sqlClient`update email_outbox set status = 'sent', sent_at = now(), last_error = null where id = ${row.id}`;
        sent += 1;
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : 'send failed';
        const final = row.attempts >= 6;
        const backoffSeconds = Math.min(2 ** row.attempts * 30, 3600);
        await sqlClient`
          update email_outbox
          set status = ${final ? 'failed' : 'queued'},
              last_error = ${message.slice(0, 500)},
              next_attempt_at = now() + ${`${backoffSeconds} seconds`}::interval
          where id = ${row.id}
        `;
      }
    }
    return { sent, failed };
  }
}
