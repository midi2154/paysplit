import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../../config.js';
import { logger, maskEmail } from '../../logger.js';
import type { Mailer, MailMessage } from '../../ports/mailer.js';

/** Development transport: writes .eml files (gitignored) instead of logging email contents/secrets. */
export class ConsoleMailer implements Mailer {
  readonly kind = 'console' as const;
  private readonly dir = resolve(process.cwd(), config.mail.devMailDir);

  async send(message: MailMessage): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const safeRecipient = message.to.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filename = `${Date.now()}-${safeRecipient}.eml`;
    const eml = [
      `From: ${config.mail.from}`,
      `To: ${message.to}`,
      `Subject: ${message.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      message.html,
    ].join('\r\n');
    await writeFile(resolve(this.dir, filename), eml, 'utf8');
    logger.info({ to: maskEmail(message.to), file: filename }, 'email written to dev outbox');
  }
}

export class SmtpMailer implements Mailer {
  readonly kind = 'smtp' as const;
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter {
    if (!this.transporter) {
      if (!config.mail.password) {
        throw new Error('SMTP_PASSWORD is not configured');
      }
      this.transporter = nodemailer.createTransport({
        host: config.mail.host,
        port: config.mail.port,
        secure: config.mail.secure,
        auth: { user: config.mail.username, pass: config.mail.password },
      });
    }
    return this.transporter;
  }

  async send(message: MailMessage): Promise<void> {
    await this.getTransporter().sendMail({
      from: config.mail.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}

export function createMailer(): Mailer {
  return config.mail.transport === 'smtp' ? new SmtpMailer() : new ConsoleMailer();
}
