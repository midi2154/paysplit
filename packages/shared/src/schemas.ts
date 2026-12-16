import { z } from 'zod';
import {
  ALLOCATION_METHODS,
  BENEFICIARY_CATEGORIES,
  DESTINATION_TYPES,
  KYC_ID_TYPES,
  RULE_STATUSES,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  WALLET_CATEGORIES,
} from './constants.js';
import { parseAmountToMinor, parseMinorString, MAX_AMOUNT_MINOR } from './money.js';

/* ------------------------------------------------------------------ *
 * primitives
 * ------------------------------------------------------------------ */

export const idSchema = z.string().uuid('Invalid id');
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(254)
  .email('Enter a valid email address');

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(60)
  .regex(/^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/, 'Use letters, spaces, apostrophes or hyphens');

export const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(128, 'Use at most 128 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

/** Canonical wire amount: base-10 integer string of minor units. */
export const minorAmountSchema = z
  .string()
  .trim()
  .regex(/^\d{1,15}$/, 'Enter a whole amount in minor units')
  .refine((v) => parseMinorString(v) > 0n, 'Amount must be greater than zero')
  .refine((v) => parseMinorString(v) <= MAX_AMOUNT_MINOR, 'Amount is above the payment limit');

export const optionalMinorAmountSchema = z
  .string()
  .trim()
  .optional()
  .refine((v) => v === undefined || v === '' || /^\d{1,15}$/.test(v), 'Invalid amount')
  .refine(
    (v) => v === undefined || v === '' || parseMinorString(v) > 0n,
    'Amount must be greater than zero',
  );

/** Human decimal amount, normalised to canonical minor units on the API boundary. */
export const decimalAmountSchema = z
  .string()
  .trim()
  .min(1, 'Required')
  .superRefine((v, ctx) => {
    try {
      const minor = parseAmountToMinor(v);
      if (minor <= 0n) ctx.addIssue({ code: 'custom', message: 'Amount must be greater than zero' });
      if (minor > MAX_AMOUNT_MINOR)
        ctx.addIssue({ code: 'custom', message: 'Amount is above the payment limit' });
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid amount' });
    }
  })
  .transform((v) => parseAmountToMinor(v).toString());

export const countrySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'Use a two-letter country code');

const NG_PHONE_RE = /^(?:\+?234|0)[789]\d{9}$/;
const INTL_PHONE_RE = /^\+?[1-9]\d{6,14}$/;

export function normalisePhone(country: string, phone: string): string {
  const digits = phone.replace(/[\s()-]/g, '').trim();
  if (country === 'NG') {
    if (digits.startsWith('+234')) return digits;
    if (digits.startsWith('234')) return `+${digits}`;
    if (digits.startsWith('0')) return `+234${digits.slice(1)}`;
    return digits;
  }
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export const phoneSchema = (country: string) =>
  z
    .string()
    .trim()
    .min(7, 'Enter a valid phone number')
    .max(20)
    .superRefine((v, ctx) => {
      const normalised = normalisePhone(country, v);
      const re = country === 'NG' ? NG_PHONE_RE : INTL_PHONE_RE;
      const candidate = country === 'NG' ? normalised.replace(/^\+/, '') : normalised;
      const ok =
        country === 'NG'
          ? re.test(v.replace(/[\s()-]/g, '')) || re.test(candidate)
          : INTL_PHONE_RE.test(candidate) || INTL_PHONE_RE.test(v);
      if (!ok) ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number' });
    });

/* ------------------------------------------------------------------ *
 * auth
 * ------------------------------------------------------------------ */

export const registerSchema = z
  .object({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms' }),
    }),
  })
  .superRefine((v, ctx) => {
    if (v.password !== v.confirmPassword)
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(128),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(256),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.password !== v.confirmPassword)
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.password !== v.confirmPassword)
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match' });
  });

export const verifyEmailSchema = z.object({ token: z.string().min(20).max(256) });
export const resendVerificationSchema = z.object({ email: emailSchema });

/* ------------------------------------------------------------------ *
 * profile & KYC
 * ------------------------------------------------------------------ */

export const profileSchema = z.object({
  country: countrySchema,
  phone: z.string().trim().min(7).max(20),
  timezone: z.string().trim().max(64).optional(),
});

export const expectedSalaryDaySchema = z.object({
  expectedSalaryDay: z.coerce
    .number()
    .int()
    .min(1, 'Choose a day between 1 and 31')
    .max(31, 'Choose a day between 1 and 31')
    .nullable(),
});

export const notificationPreferencesSchema = z.object({
  notifyTransactions: z.boolean(),
  notifySummaries: z.boolean(),
});

export const kycSubmitSchema = z.object({
  country: countrySchema,
  idType: z.enum(KYC_ID_TYPES),
  idNumber: z
    .string()
    .trim()
    .regex(/^\d{11}$/, 'Enter the 11-digit number')
    .describe('BVN or NIN — encrypted at rest, never logged'),
  selfieImage: z
    .string()
    .min(100, 'Capture a selfie')
    .max(8_000_000, 'Image is too large')
    .regex(/^[A-Za-z0-9+/=\r\n]+$/, 'Invalid image data'),
  consent: z.literal(true),
});

/* ------------------------------------------------------------------ *
 * wallets & beneficiaries
 * ------------------------------------------------------------------ */

export const walletCreateSchema = z.object({
  name: z.string().trim().min(1, 'Give the wallet a name').max(80),
  category: z.enum(WALLET_CATEGORIES),
  targetAmount: optionalMinorAmountSchema,
  description: z.string().trim().max(500).optional(),
});

export const walletUpdateSchema = walletCreateSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  'Nothing to update',
);

export const beneficiaryLookupSchema = z.object({
  bankCode: z.string().trim().min(2).max(10),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a 10-digit account number'),
});

export const beneficiaryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Give the beneficiary a name').max(80),
  category: z.enum(BENEFICIARY_CATEGORIES),
  bankCode: z.string().trim().min(2).max(10),
  bankName: z.string().trim().min(1).max(100),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a 10-digit account number'),
  accountName: z.string().trim().min(1, 'Resolve the account name').max(120),
  narration: z.string().trim().max(100).optional(),
});

export const beneficiaryUpdateSchema = beneficiaryCreateSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  'Nothing to update',
);

/* ------------------------------------------------------------------ *
 * rules
 * ------------------------------------------------------------------ */

export const ruleCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Give the rule a name').max(80),
    destinationType: z.enum(DESTINATION_TYPES),
    destinationId: idSchema,
    method: z.enum(ALLOCATION_METHODS),
    /** fixed: minor-unit integer string; percentage: basis points (1..10000). */
    value: z.string().trim().min(1, 'Enter an allocation value').max(20),
    priority: z.coerce.number().int().min(1).max(10),
    activate: z.boolean().optional().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.method === 'fixed') {
      try {
        const minor = parseMinorString(v.value);
        if (minor <= 0n)
          ctx.addIssue({ code: 'custom', path: ['value'], message: 'Amount must be positive' });
        if (minor > MAX_AMOUNT_MINOR)
          ctx.addIssue({ code: 'custom', path: ['value'], message: 'Amount is above the limit' });
      } catch {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Enter a whole amount in minor units',
        });
      }
    } else {
      if (!/^\d{1,5}$/.test(v.value)) {
        ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter basis points' });
        return;
      }
      const bps = Number(v.value);
      if (bps < 1 || bps > 10_000)
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Percentage must be between 0 and 100',
        });
    }
  });

export const ruleUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    method: z.enum(ALLOCATION_METHODS).optional(),
    value: z.string().trim().min(1).max(20).optional(),
    priority: z.coerce.number().int().min(1).max(10).optional(),
    status: z.enum(['draft', 'active', 'paused']).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const ruleStatusSchema = z.object({
  status: z.enum(['draft', 'active', 'paused']),
});

export const ruleListQuerySchema = z.object({
  status: z.enum(RULE_STATUSES).optional(),
});

/* ------------------------------------------------------------------ *
 * split execution
 * ------------------------------------------------------------------ */

export const runNowPreviewSchema = z.object({
  salaryPaymentId: idSchema.optional(),
});

export const runNowConfirmSchema = z.object({
  salaryPaymentId: idSchema.optional(),
});

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'Idempotency key is too short')
  .max(255);

export const moveToSalarySchema = z.object({
  amount: minorAmountSchema,
  idempotencyKey: idempotencyKeySchema.optional(),
});

/* ------------------------------------------------------------------ *
 * transactions, statements
 * ------------------------------------------------------------------ */

export const transactionQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(200).optional(),
  type: z.enum(TRANSACTION_TYPES).optional(),
  status: z.enum(TRANSACTION_STATUSES).optional(),
  walletId: idSchema.optional(),
  beneficiaryId: idSchema.optional(),
  executionId: idSchema.optional(),
  search: z.string().trim().max(120).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const statementQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  format: z.enum(['csv', 'pdf']).default('csv'),
});

export const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(200).optional(),
  unreadOnly: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
});

/* ------------------------------------------------------------------ *
 * admin
 * ------------------------------------------------------------------ */

export const adminPayInSchema = z.object({
  userId: idSchema,
  amount: minorAmountSchema,
  note: z.string().trim().max(200).optional(),
});

export const adminUserQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(200).optional(),
  search: z.string().trim().max(120).optional(),
  verified: z
    .union([z.enum(['true', 'false']), z.boolean()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
});

export const adminSalaryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(200).optional(),
  status: z.enum(['pending', 'confirmed', 'failed', 'ignored']).optional(),
  userId: idSchema.optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(200).optional(),
});

/* ------------------------------------------------------------------ *
 * types
 * ------------------------------------------------------------------ */

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type KycSubmitInput = z.infer<typeof kycSubmitSchema>;
export type WalletCreateInput = z.infer<typeof walletCreateSchema>;
export type WalletUpdateInput = z.infer<typeof walletUpdateSchema>;
export type BeneficiaryCreateInput = z.infer<typeof beneficiaryCreateSchema>;
export type BeneficiaryUpdateInput = z.infer<typeof beneficiaryUpdateSchema>;
export type RuleCreateInput = z.infer<typeof ruleCreateSchema>;
export type RuleUpdateInput = z.infer<typeof ruleUpdateSchema>;
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;
export type AdminPayInInput = z.infer<typeof adminPayInSchema>;
