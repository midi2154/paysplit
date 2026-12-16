export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  readonly kind: 'console' | 'smtp' | 'memory';
  send(message: MailMessage): Promise<void>;
}
