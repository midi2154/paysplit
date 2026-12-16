import { config } from './config.js';
import { HePaidPaymentProvider } from './adapters/payments/hepaid/adapter.js';
import { DojahVerificationProvider } from './adapters/kyc/dojah/adapter.js';
import { createMailer } from './adapters/mail/mailers.js';
import type { Mailer } from './ports/mailer.js';
import type { PaymentProvider } from './ports/payment-provider.js';
import type { VerificationProvider } from './ports/verification-provider.js';
import { VerificationRegionRouter } from './region-router.js';
import { EmailService } from './application/email-service.js';
import { NotificationService } from './application/notification-service.js';
import { LedgerService } from './application/ledger-service.js';
import { AuthService } from './application/auth-service.js';
import { KycService } from './application/kyc-service.js';
import { WalletService } from './application/wallet-service.js';
import { BeneficiaryService } from './application/beneficiary-service.js';
import { RuleService } from './application/rule-service.js';
import { SplitService } from './application/split-service.js';
import { TransferService } from './application/transfer-service.js';
import { SalaryService } from './application/salary-service.js';
import { WebhookService } from './application/webhook-service.js';
import { TransactionService } from './application/transaction-service.js';
import { DashboardService } from './application/dashboard-service.js';
import { ProfileService } from './application/profile-service.js';
import { ReconciliationService } from './application/reconciliation-service.js';
import { AdminService } from './application/admin-service.js';
import { JobRunner, SchedulerService } from './application/scheduler-service.js';

export interface Container {
  payments: PaymentProvider;
  verification: VerificationProvider;
  mailer: Mailer;
  emails: EmailService;
  notifications: NotificationService;
  ledger: LedgerService;
  auth: AuthService;
  kyc: KycService;
  wallets: WalletService;
  beneficiaries: BeneficiaryService;
  rules: RuleService;
  splits: SplitService;
  transfers: TransferService;
  salary: SalaryService;
  webhooks: WebhookService;
  transactions: TransactionService;
  dashboard: DashboardService;
  profile: ProfileService;
  reconciliation: ReconciliationService;
  admin: AdminService;
  runner: JobRunner;
  scheduler: SchedulerService;
}

export interface ContainerOverrides {
  payments?: PaymentProvider;
  verification?: VerificationProvider;
  mailer?: Mailer;
}

export function buildContainer(overrides: ContainerOverrides = {}): Container {
  const mailer = overrides.mailer ?? createMailer();
  const emails = new EmailService(mailer);
  const notifications = new NotificationService(emails);
  const payments =
    overrides.payments ??
    new HePaidPaymentProvider({
      baseUrl: config.hepaid.baseUrl,
      secretKey: config.hepaid.secretKey,
      timeoutMs: config.hepaid.timeoutMs,
      webhookSecret: config.hepaid.webhookSecret,
      webhookToleranceSeconds: config.hepaid.webhookToleranceSeconds,
    });
  const dojah = new DojahVerificationProvider({
    baseUrl: config.dojah.baseUrl,
    appId: config.dojah.appId,
    secretKey: config.dojah.secretKey,
    timeoutMs: config.dojah.timeoutMs,
  });
  const router = new VerificationRegionRouter(dojah);
  const verification: VerificationProvider =
    overrides.verification ?? {
      name: 'region-router',
      country: '*',
      verifyIdentity: (input) => router.verify(input),
    };

  const ledger = new LedgerService();
  const auth = new AuthService({ emails, notifications });
  const splits = new SplitService({ ledger, notifications });
  const transfers = new TransferService({ payments, ledger, notifications, split: splits });
  const salary = new SalaryService({ payments, ledger, notifications });
  const kyc = new KycService({ payments, verification, emails, notifications });
  const wallets = new WalletService({ ledger, notifications });
  const transactions = new TransactionService(ledger);
  const reconciliation = new ReconciliationService({ payments, ledger });
  const runner = new JobRunner({ transfers, kyc, emails, reconciliation });
  const scheduler = new SchedulerService({
    runner,
    splits,
    transfers,
    emails,
    reconciliation,
    notifications,
  });

  return {
    payments,
    verification,
    mailer,
    emails,
    notifications,
    ledger,
    auth,
    kyc,
    wallets,
    beneficiaries: new BeneficiaryService(payments),
    rules: new RuleService(),
    splits,
    transfers,
    salary,
    webhooks: new WebhookService({ payments, salary, split: splits, transfers }),
    transactions,
    dashboard: new DashboardService({ ledger, wallets, splits, transactions, kyc }),
    profile: new ProfileService({ kyc }),
    reconciliation,
    admin: new AdminService({ salary, splits, payments }),
    runner,
    scheduler,
  };
}
