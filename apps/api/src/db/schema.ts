import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    role: text('role').notNull().default('user'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    disabledAt: timestamp('disabled_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    lastLoginIp: text('last_login_ip'),
    lastLoginUa: text('last_login_ua'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('users_role_check', sql`${t.role} in ('user', 'admin')`),
    index('users_role_idx').on(t.role),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    csrfHash: text('csrf_hash').notNull(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const emailVerificationTokens = pgTable(
  'email_verification_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('email_verification_user_idx').on(t.userId)],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    requestedIp: text('requested_ip'),
    createdAt: createdAt(),
  },
  (t) => [index('password_reset_user_idx').on(t.userId)],
);

export const profiles = pgTable(
  'profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    country: char('country', { length: 2 }),
    phone: text('phone'),
    timezone: text('timezone').notNull().default('Africa/Lagos'),
    expectedSalaryDay: smallint('expected_salary_day'),
    notifyTransactions: boolean('notify_transactions').notNull().default(true),
    notifySummaries: boolean('notify_summaries').notNull().default(true),
    updatedAt: updatedAt(),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'profiles_expected_day_check',
      sql`${t.expectedSalaryDay} is null or (${t.expectedSalaryDay} between 1 and 31)`,
    ),
  ],
);

export const kycVerifications = pgTable(
  'kyc_verifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    country: char('country', { length: 2 }),
    idType: text('id_type'),
    status: text('status').notNull().default('not_started'),
    providerRef: text('provider_ref'),
    maskedIdentifier: text('masked_identifier'),
    /** AES-256-GCM ciphertext; wiped after provider account provisioning. */
    identifierEnc: text('identifier_enc'),
    selfieConfidenceBps: integer('selfie_confidence_bps'),
    livenessPassed: boolean('liveness_passed'),
    failureReason: text('failure_reason'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'kyc_status_check',
      sql`${t.status} in ('not_started','in_progress','pending_review','action_required','approved','rejected','reverification_required')`,
    ),
    check('kyc_id_type_check', sql`${t.idType} is null or ${t.idType} in ('bvn','nin')`),
    index('kyc_user_idx').on(t.userId, t.createdAt),
  ],
);

export const salaryAccounts = pgTable(
  'salary_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    providerRef: text('provider_ref').notNull().unique(),
    status: text('status').notNull().default('pending'),
    bankCode: text('bank_code'),
    bankName: text('bank_name'),
    accountNumberEnc: text('account_number_enc'),
    accountNumberMasked: text('account_number_masked'),
    accountName: text('account_name'),
    failureReason: text('failure_reason'),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'salary_accounts_status_check',
      sql`${t.status} in ('pending','active','failed','deactivated')`,
    ),
    index('salary_accounts_status_idx').on(t.status),
  ],
);

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull(),
    targetMinor: bigint('target_minor', { mode: 'bigint' }),
    description: text('description'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('wallets_target_check', sql`${t.targetMinor} is null or ${t.targetMinor} > 0`),
    uniqueIndex('wallets_user_name_unique')
      .on(t.userId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    index('wallets_user_idx').on(t.userId),
  ],
);

export const beneficiaries = pgTable(
  'beneficiaries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull(),
    bankCode: text('bank_code').notNull(),
    bankName: text('bank_name').notNull(),
    accountNumberEnc: text('account_number_enc').notNull(),
    accountNumberHash: text('account_number_hash').notNull(),
    accountNumberMasked: text('account_number_masked').notNull(),
    accountName: text('account_name').notNull(),
    narration: text('narration'),
    removedAt: timestamp('removed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('beneficiaries_user_idx').on(t.userId),
    uniqueIndex('beneficiaries_user_account_unique')
      .on(t.userId, t.bankCode, t.accountNumberHash)
      .where(sql`${t.removedAt} is null`),
  ],
);

export const splitRules = pgTable(
  'split_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    destinationType: text('destination_type').notNull(),
    walletId: uuid('wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
    beneficiaryId: uuid('beneficiary_id').references(() => beneficiaries.id, {
      onDelete: 'set null',
    }),
    method: text('method').notNull(),
    /** fixed => minor units; percentage => basis points */
    value: bigint('value', { mode: 'bigint' }).notNull(),
    priority: smallint('priority').notNull().default(10),
    status: text('status').notNull().default('draft'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    check('split_rules_destination_check', sql`${t.destinationType} in ('wallet','beneficiary')`),
    check(
      'split_rules_exactly_one_destination',
      sql`((${t.walletId} is not null)::int + (${t.beneficiaryId} is not null)::int) = 1`,
    ),
    check('split_rules_method_check', sql`${t.method} in ('fixed','percentage')`),
    check('split_rules_value_check', sql`${t.value} > 0`),
    check(
      'split_rules_percentage_check',
      sql`${t.method} <> 'percentage' or ${t.value} <= 10000`,
    ),
    check('split_rules_priority_check', sql`${t.priority} between 1 and 10`),
    check('split_rules_status_check', sql`${t.status} in ('draft','active','paused','deleted')`),
    uniqueIndex('split_rules_wallet_unique')
      .on(t.userId, t.walletId)
      .where(sql`${t.walletId} is not null and ${t.status} <> 'deleted'`),
    uniqueIndex('split_rules_beneficiary_unique')
      .on(t.userId, t.beneficiaryId)
      .where(sql`${t.beneficiaryId} is not null and ${t.status} <> 'deleted'`),
    index('split_rules_user_status_idx').on(t.userId, t.status, t.priority),
  ],
);

export const salaryPayments = pgTable(
  'salary_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
    feeMinor: bigint('fee_minor', { mode: 'bigint' }).notNull().default(sql`0`),
    currency: char('currency', { length: 3 }).notNull().default('NGN'),
    providerEventId: text('provider_event_id').notNull().unique(),
    providerRef: text('provider_ref').notNull().unique(),
    status: text('status').notNull().default('confirmed'),
    source: text('source').notNull().default('provider'),
    adminId: uuid('admin_id').references(() => users.id, { onDelete: 'set null' }),
    adminNote: text('admin_note'),
    metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('salary_payments_amount_check', sql`${t.amountMinor} > 0`),
    check(
      'salary_payments_status_check',
      sql`${t.status} in ('pending','confirmed','failed','ignored')`,
    ),
    check('salary_payments_source_check', sql`${t.source} in ('provider','admin_test')`),
    index('salary_payments_user_idx').on(t.userId, t.createdAt),
  ],
);

export const splitExecutions = pgTable(
  'split_executions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    salaryPaymentId: uuid('salary_payment_id')
      .notNull()
      .references(() => salaryPayments.id, { onDelete: 'restrict' }),
    trigger: text('trigger').notNull(),
    payCycleKey: text('pay_cycle_key').notNull(),
    baseMinor: bigint('base_minor', { mode: 'bigint' }).notNull(),
    status: text('status').notNull().default('pending'),
    remainderMinor: bigint('remainder_minor', { mode: 'bigint' }).notNull().default(sql`0`),
    totalAllocatedMinor: bigint('total_allocated_minor', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    totalWalletMinor: bigint('total_wallet_minor', { mode: 'bigint' }).notNull().default(sql`0`),
    totalBeneficiaryMinor: bigint('total_beneficiary_minor', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    idempotencyKey: text('idempotency_key').unique(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('split_executions_trigger_check', sql`${t.trigger} in ('auto','manual','scheduled','admin')`),
    check(
      'split_executions_status_check',
      sql`${t.status} in ('pending','successful','partially_completed','failed')`,
    ),
    uniqueIndex('split_executions_auto_unique')
      .on(t.salaryPaymentId)
      .where(sql`${t.trigger} in ('auto','scheduled','admin')`),
    uniqueIndex('split_executions_cycle_unique')
      .on(t.userId, t.payCycleKey)
      .where(sql`${t.trigger} in ('auto','scheduled')`),
    index('split_executions_user_idx').on(t.userId, t.createdAt),
  ],
);

export const splitExecutionItems = pgTable(
  'split_execution_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    executionId: uuid('execution_id')
      .notNull()
      .references(() => splitExecutions.id, { onDelete: 'cascade' }),
    ruleId: uuid('rule_id').references(() => splitRules.id, { onDelete: 'set null' }),
    ruleSnapshot: jsonb('rule_snapshot').$type<Record<string, unknown>>().notNull(),
    destinationType: text('destination_type').notNull(),
    destinationId: uuid('destination_id').notNull(),
    destinationName: text('destination_name').notNull(),
    destinationCategory: text('destination_category'),
    method: text('method').notNull(),
    value: bigint('value', { mode: 'bigint' }).notNull(),
    priority: smallint('priority').notNull(),
    requestedMinor: bigint('requested_minor', { mode: 'bigint' }).notNull(),
    allocatedMinor: bigint('allocated_minor', { mode: 'bigint' }).notNull(),
    availableAtEvaluationMinor: bigint('available_at_evaluation_minor', { mode: 'bigint' })
      .notNull(),
    status: text('status').notNull(),
    reason: text('reason'),
    transactionId: uuid('transaction_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'split_items_status_check',
      sql`${t.status} in ('allocated','pending','success','failed','skipped_insufficient_funds','reversed')`,
    ),
    check('split_items_amounts_check', sql`${t.requestedMinor} >= 0 and ${t.allocatedMinor} >= 0`),
    index('split_items_execution_idx').on(t.executionId),
  ],
);

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reference: text('reference').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    type: text('type').notNull(),
    status: text('status').notNull(),
    amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
    feeMinor: bigint('fee_minor', { mode: 'bigint' }).notNull().default(sql`0`),
    currency: char('currency', { length: 3 }).notNull().default('NGN'),
    description: text('description').notNull(),
    source: text('source').notNull(),
    destination: text('destination').notNull(),
    providerRef: text('provider_ref'),
    walletId: uuid('wallet_id').references(() => wallets.id, { onDelete: 'set null' }),
    beneficiaryId: uuid('beneficiary_id').references(() => beneficiaries.id, {
      onDelete: 'set null',
    }),
    executionId: uuid('execution_id').references(() => splitExecutions.id, { onDelete: 'set null' }),
    ruleId: uuid('rule_id').references(() => splitRules.id, { onDelete: 'set null' }),
    salaryPaymentId: uuid('salary_payment_id').references(() => salaryPayments.id, {
      onDelete: 'set null',
    }),
    idempotencyKey: text('idempotency_key').unique(),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    failureReason: text('failure_reason'),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [
    check('transactions_amount_check', sql`${t.amountMinor} > 0`),
    check('transactions_fee_check', sql`${t.feeMinor} >= 0`),
    check(
      'transactions_type_check',
      sql`${t.type} in ('salary_in','wallet_allocation','beneficiary_transfer','wallet_to_salary','fee','reversal')`,
    ),
    check(
      'transactions_status_check',
      sql`${t.status} in ('pending','success','failed','retrying','reversed','unknown')`,
    ),
    index('transactions_user_created_idx').on(t.userId, t.createdAt),
    index('transactions_status_idx').on(t.status, t.nextAttemptAt),
    index('transactions_provider_ref_idx').on(t.providerRef),
    index('transactions_execution_idx').on(t.executionId),
  ],
);

export const transferAttempts = pgTable(
  'transfer_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    attemptNo: integer('attempt_no').notNull(),
    requestHash: text('request_hash').notNull(),
    providerRef: text('provider_ref'),
    outcome: text('outcome').notNull(),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('transfer_attempts_unique').on(t.transactionId, t.attemptNo)],
);

export const ledgerAccounts = pgTable(
  'ledger_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'restrict' }),
    walletId: uuid('wallet_id').references(() => wallets.id, { onDelete: 'restrict' }),
    currency: char('currency', { length: 3 }).notNull().default('NGN'),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'ledger_accounts_kind_check',
      sql`${t.kind} in ('provider_holding','user_salary','user_wallet','in_flight','fees')`,
    ),
    uniqueIndex('ledger_accounts_owner_kind_unique')
      .on(t.ownerUserId, t.kind)
      .where(sql`${t.walletId} is null`),
    uniqueIndex('ledger_accounts_wallet_unique')
      .on(t.walletId)
      .where(sql`${t.walletId} is not null`),
    uniqueIndex('ledger_accounts_global_unique')
      .on(t.kind)
      .where(sql`${t.ownerUserId} is null and ${t.walletId} is null`),
  ],
);

export const journalEntries = pgTable(
  'journal_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transactionId: uuid('transaction_id').references(() => transactions.id, { onDelete: 'set null' }),
    memo: text('memo').notNull(),
    dedupeKey: text('dedupe_key').notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [index('journal_entries_created_idx').on(t.createdAt)],
);

export const ledgerLines = pgTable(
  'ledger_lines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    entryId: uuid('entry_id')
      .notNull()
      .references(() => journalEntries.id, { onDelete: 'restrict' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => ledgerAccounts.id, { onDelete: 'restrict' }),
    direction: text('direction').notNull(),
    amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
    currency: char('currency', { length: 3 }).notNull().default('NGN'),
    createdAt: createdAt(),
  },
  (t) => [
    check('ledger_lines_direction_check', sql`${t.direction} in ('debit','credit')`),
    check('ledger_lines_amount_check', sql`${t.amountMinor} > 0`),
    index('ledger_lines_account_idx').on(t.accountId),
    index('ledger_lines_entry_idx').on(t.entryId),
  ],
);

export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    signatureOk: boolean('signature_ok').notNull(),
    payload: jsonb('payload').$type<unknown>().notNull(),
    status: text('status').notNull().default('received'),
    error: text('error'),
    receivedAt: createdAt(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('webhook_events_provider_event_unique').on(t.provider, t.eventId),
    check(
      'webhook_events_status_check',
      sql`${t.status} in ('received','processed','ignored','failed')`,
    ),
    index('webhook_events_received_idx').on(t.receivedAt),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    link: text('link'),
    dedupeKey: text('dedupe_key').notNull().unique(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)],
);

export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    toEmail: text('to_email').notNull(),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    template: text('template').notNull(),
    dedupeKey: text('dedupe_key').notNull().unique(),
    status: text('status').notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check('email_outbox_status_check', sql`${t.status} in ('queued','sent','failed')`),
    index('email_outbox_status_idx').on(t.status, t.nextAttemptAt),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorRole: text('actor_role'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    ip: text('ip'),
    userAgent: text('user_agent'),
    meta: jsonb('meta').$type<Record<string, unknown> | null>(),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_log_created_idx').on(t.createdAt),
    index('audit_log_actor_idx').on(t.actorId, t.createdAt),
  ],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    key: text('key').notNull(),
    requestHash: text('request_hash').notNull(),
    responseStatus: integer('response_status'),
    responseBody: jsonb('response_body').$type<unknown>(),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex('idempotency_keys_unique').on(t.userId, t.endpoint, t.key)],
);

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: text('status').notNull().default('queued'),
    dedupeKey: text('dedupe_key').unique(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(10),
    runAt: timestamp('run_at', { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('jobs_status_check', sql`${t.status} in ('queued','running','done','failed')`),
    index('jobs_due_idx').on(t.status, t.runAt),
  ],
);

export const reconciliationRuns = pgTable('reconciliation_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  checkedAccounts: integer('checked_accounts').notNull().default(0),
  findings: integer('findings').notNull().default(0),
  error: text('error'),
});

export const reconciliationFindings = pgTable(
  'reconciliation_findings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id').references(() => reconciliationRuns.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    severity: text('severity').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    message: text('message').notNull(),
    details: jsonb('details').$type<Record<string, unknown> | null>(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      'reconciliation_findings_severity_check',
      sql`${t.severity} in ('info','warning','critical')`,
    ),
    index('reconciliation_findings_created_idx').on(t.createdAt),
  ],
);

export const schema = {
  users,
  sessions,
  emailVerificationTokens,
  passwordResetTokens,
  profiles,
  kycVerifications,
  salaryAccounts,
  wallets,
  beneficiaries,
  splitRules,
  salaryPayments,
  splitExecutions,
  splitExecutionItems,
  transactions,
  transferAttempts,
  ledgerAccounts,
  journalEntries,
  ledgerLines,
  webhookEvents,
  notifications,
  emailOutbox,
  auditLog,
  idempotencyKeys,
  jobs,
  reconciliationRuns,
  reconciliationFindings,
};
