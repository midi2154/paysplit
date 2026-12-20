'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Users,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { formatMinor, type Beneficiary, type Wallet } from '@paysplit/shared';
import { cn } from '@/components/ui';
import { walletAvatarColor } from './shared';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface RuleFormValues {
  name: string;
  priority: number;
  destinationType: 'wallet' | 'beneficiary';
  destinationId: string;
  method: 'fixed' | 'percentage';
  value: string;
}

export interface RuleFormErrors {
  name?: string;
  destination?: string;
  value?: string;
}

export interface LockedDestination {
  name: string;
  type: 'wallet' | 'beneficiary';
}

export interface DestinationOption {
  id: string;
  name: string;
  subtitle?: string;
  disabled?: boolean;
  reason?: string;
  color?: string;
}

const labelClass = 'mb-1.5 block text-sm font-medium text-[#344054]';
const fieldBase =
  'h-[47px] w-full rounded-xl border bg-white px-3.5 text-[15px] text-ink-950 placeholder:text-ink-500 transition focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:cursor-not-allowed disabled:bg-ink-50 lg:h-[60px] lg:text-base';

function fieldBorder(hasError: boolean) {
  return hasError ? 'border-danger' : 'border-[#D0D5DD] hover:border-ink-300';
}

const destinationTypes = [
  {
    key: 'wallet',
    title: 'Move to Wallet',
    description: 'Internal budget, savings account.',
    Icon: WalletIcon,
  },
  {
    key: 'beneficiary',
    title: 'Send to Beneficiary',
    description: 'External bank payout',
    Icon: Users,
  },
] as const;

/* ------------------------------------------------------------------ */
/* Destination picker (6579:12145 / 6579:12396)                        */
/* ------------------------------------------------------------------ */

export function DestinationPicker({
  open,
  onClose,
  kind,
  items,
  selectedId,
  onSelect,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  kind: 'wallet' | 'beneficiary';
  items: DestinationOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  loading?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="destination-picker-title"
        className="animate-pop-in relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[32px] bg-[#FBFBFB] shadow-2xl sm:max-w-md sm:rounded-[24px]"
      >
        <div
          className="relative shrink-0 px-6 pb-4 pt-8 text-center"
          style={{
            background:
              'linear-gradient(180deg, #FFFFFF 0%, rgba(255,255,255,0.75) 55%, rgba(255,255,255,0) 100%)',
          }}
        >
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-2xl bg-white/70 text-ink-950 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          <h2
            id="destination-picker-title"
            className="text-xl font-semibold text-[#101828]"
          >
            {kind === 'wallet' ? 'Choose Wallet' : 'Choose Beneficiary'}
          </h2>
          <p className="mx-auto mt-1 max-w-[260px] text-sm leading-5 text-[#475467]">
            {kind === 'wallet'
              ? 'Select the wallet you want to add to the split rule'
              : 'Select the beneficiary you want to add to the split rule'}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-ink-950">
                No {kind === 'wallet' ? 'wallets' : 'beneficiaries'} yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                Create one first, then come back to add it to a split rule.
              </p>
              <Link
                href={kind === 'wallet' ? '/wallets/new' : '/beneficiaries/new'}
                className="mt-3 inline-flex h-10 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800"
              >
                Create {kind === 'wallet' ? 'wallet' : 'beneficiary'}
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const selected = selectedId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={item.disabled}
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => {
                        onSelect(item.id);
                        onClose();
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-xl bg-white px-4 py-4 text-left transition hover:bg-brand-50/40 focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-white',
                        selected && 'ring-1 ring-brand-500',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        {kind === 'wallet' ? (
                          <span
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: item.color ?? '#33A7F5' }}
                            aria-hidden
                          >
                            {item.name.slice(0, 1).toUpperCase()}
                          </span>
                        ) : null}
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink-950">
                            {item.name}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[#9E9E9E]">
                            {item.disabled ? (item.reason ?? 'Already has a rule') : item.subtitle}
                          </span>
                        </span>
                      </span>
                      {selected ? (
                        <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                      ) : (
                        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink-300" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared form fields (create + edit)                                  */
/* ------------------------------------------------------------------ */

export function RuleFields({
  idPrefix,
  values,
  onChange,
  errors = {},
  wallets,
  beneficiaries,
  destinationsLoading,
  lockedDestination,
  disabled,
}: {
  idPrefix: string;
  values: RuleFormValues;
  onChange: (patch: Partial<RuleFormValues>) => void;
  errors?: RuleFormErrors;
  wallets?: Wallet[];
  beneficiaries?: Beneficiary[];
  destinationsLoading?: boolean;
  lockedDestination?: LockedDestination;
  disabled?: boolean;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const walletOptions: DestinationOption[] = (wallets ?? []).map((wallet, index) => ({
    id: wallet.id,
    name: wallet.name,
    subtitle: `Current balance ${formatMinor(wallet.balance)}`,
    disabled: Boolean(wallet.rule),
    reason: wallet.rule ? `Already has a rule: ${wallet.rule.name}` : undefined,
    color: walletAvatarColor(index),
  }));

  const beneficiaryOptions: DestinationOption[] = (beneficiaries ?? []).map((beneficiary) => ({
    id: beneficiary.id,
    name: beneficiary.name,
    subtitle: `${beneficiary.bankName} · ${beneficiary.accountNumberMasked}`,
    disabled: Boolean(beneficiary.rule),
    reason: beneficiary.rule ? `Already has a rule: ${beneficiary.rule.name}` : undefined,
  }));

  const isWallet = values.destinationType === 'wallet';
  const options = isWallet ? walletOptions : beneficiaryOptions;
  const selectedDestination = options.find((option) => option.id === values.destinationId);
  const destinationKindLabel = isWallet ? 'Wallet' : 'Beneficiary';

  const sanitizeValue = (raw: string) =>
    values.method === 'fixed' ? raw.replace(/[^\d.,]/g, '') : raw.replace(/[^\d.]/g, '');

  const valueHint =
    values.method === 'percentage'
      ? 'Percentages use the original confirmed salary as the base, floored to the kobo.'
      : 'Must be fully fundable from the remaining salary, or the rule is skipped whole.';

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <div>
          <label htmlFor={`${idPrefix}-name`} className={labelClass}>
            Rule Name <span className="text-danger" aria-hidden>*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            value={values.name}
            onChange={(event) => onChange({ name: event.target.value })}
            maxLength={80}
            autoComplete="off"
            disabled={disabled}
            placeholder="e.g Emergency Buffer"
            aria-required="true"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${idPrefix}-name-error` : undefined}
            className={cn(fieldBase, fieldBorder(Boolean(errors.name)))}
          />
          {errors.name ? (
            <p id={`${idPrefix}-name-error`} className="mt-1.5 text-xs text-danger" role="alert">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-priority`} className={labelClass}>
            Priority
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}-priority`}
              value={values.priority}
              disabled={disabled}
              onChange={(event) => onChange({ priority: Number(event.target.value) })}
              className={cn(fieldBase, fieldBorder(false), 'appearance-none pr-10')}
            >
              {Array.from({ length: 10 }, (_, index) => index + 1).map((number) => (
                <option key={number} value={number}>
                  {number}
                  {number === 1 ? ' (highest)' : number === 10 ? ' (lowest)' : ''}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700"
              aria-hidden
            />
          </div>
          <p className="mt-1.5 text-xs text-ink-600">1 runs first; rules run in ascending priority.</p>
        </div>
      </div>

      {lockedDestination ? (
        <div>
          <label htmlFor={`${idPrefix}-destination-locked`} className={labelClass}>
            Destination
          </label>
          <input
            id={`${idPrefix}-destination-locked`}
            value={`${lockedDestination.name} (${lockedDestination.type === 'wallet' ? 'Wallet' : 'Beneficiary'})`}
            readOnly
            disabled
            className={cn(fieldBase, 'border-[#EDEDED] bg-ink-50')}
          />
          <p className="mt-1.5 text-xs text-ink-600">
            A rule&apos;s destination cannot be changed. Create a new rule for a different wallet or
            beneficiary.
          </p>
        </div>
      ) : (
        <>
          <fieldset>
            <legend className={labelClass}>
              Destination Type <span className="text-danger" aria-hidden>*</span>
            </legend>
            <div className="grid gap-4 lg:grid-cols-2 lg:gap-3">
              {destinationTypes.map(({ key, title, description, Icon }) => {
                const selected = values.destinationType === key;
                return (
                  <label
                    key={key}
                    className={cn(
                      'relative flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 transition focus-within:ring-2 focus-within:ring-brand-700 focus-within:ring-offset-2 lg:min-h-[66px] lg:px-3',
                      selected
                        ? 'border-ink-950 bg-[#F9F9F9] shadow-[0_0_0_1px_#171918]'
                        : 'border-[#E4E4E4] bg-white hover:border-ink-300',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${idPrefix}-destination-type`}
                      value={key}
                      checked={selected}
                      disabled={disabled}
                      onChange={() => onChange({ destinationType: key, destinationId: '' })}
                      className="sr-only"
                    />
                    <span
                      className={cn(
                        'grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-[#F2F2F2] transition',
                        selected ? 'text-ink-950' : 'text-ink-500',
                      )}
                      aria-hidden
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink-950">{title}</span>
                      <span className="mt-0.5 block truncate text-xs text-ink-600">
                        {description}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] transition',
                        selected ? 'border-ink-950' : 'border-[#D0D5DD]',
                      )}
                      aria-hidden
                    >
                      {selected ? <span className="h-3 w-3 rounded-full bg-ink-950" /> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${idPrefix}-destination-trigger`} className={labelClass}>
              Select {destinationKindLabel} <span className="text-danger" aria-hidden>*</span>
            </label>
            <button
              id={`${idPrefix}-destination-trigger`}
              type="button"
              disabled={disabled}
              onClick={() => setPickerOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={pickerOpen}
              aria-invalid={errors.destination ? true : undefined}
              aria-describedby={errors.destination ? `${idPrefix}-destination-error` : undefined}
              className={cn(
                fieldBase,
                fieldBorder(Boolean(errors.destination)),
                'flex items-center justify-between gap-3 text-left',
                !selectedDestination && 'text-ink-500',
              )}
            >
              <span className="truncate">
                {selectedDestination ? selectedDestination.name : 'Select'}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-700" aria-hidden />
            </button>
            {errors.destination ? (
              <p
                id={`${idPrefix}-destination-error`}
                className="mt-1.5 text-xs text-danger"
                role="alert"
              >
                {errors.destination}
              </p>
            ) : null}
            {!destinationsLoading && options.length === 0 ? (
              <p className="mt-2 text-xs text-ink-600">
                No {isWallet ? 'wallets' : 'beneficiaries'} yet.{' '}
                <Link
                  href={isWallet ? '/wallets/new' : '/beneficiaries/new'}
                  className="font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  Create one first
                </Link>
                .
              </p>
            ) : null}
          </div>

          <DestinationPicker
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
            kind={values.destinationType}
            items={options}
            selectedId={values.destinationId}
            onSelect={(id) => onChange({ destinationId: id })}
            loading={destinationsLoading}
          />
        </>
      )}

      {/* Allocation method & value — desktop segmented control (6170:42536) */}
      <fieldset className="hidden lg:block">
        <legend className={labelClass}>
          Allocation Method &amp; Value <span className="text-danger" aria-hidden>*</span>
        </legend>
        <div
          role="group"
          aria-label="Allocation method"
          className="inline-flex rounded-[10px] bg-[#EDEDED] p-[3px]"
        >
          {(
            [
              ['fixed', 'Fix Amount (₦)'],
              ['percentage', 'Percentage (%)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              disabled={disabled}
              aria-pressed={values.method === key}
              onClick={() => onChange({ method: key, value: '' })}
              className={cn(
                'h-[37px] rounded-[8px] px-4 text-sm transition',
                values.method === key
                  ? 'bg-white font-medium text-ink-950 shadow-sm'
                  : 'text-ink-600 hover:text-ink-950',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative mt-3">
          {values.method === 'fixed' ? (
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-ink-600"
              aria-hidden
            >
              ₦
            </span>
          ) : null}
          <input
            id={`${idPrefix}-value`}
            inputMode="decimal"
            autoComplete="off"
            disabled={disabled}
            value={values.value}
            onChange={(event) => onChange({ value: sanitizeValue(event.target.value) })}
            placeholder={values.method === 'fixed' ? 'e.g ₦30,000' : 'e.g 10'}
            aria-label={values.method === 'fixed' ? 'Amount in naira' : 'Percentage of salary'}
            aria-required="true"
            aria-invalid={errors.value ? true : undefined}
            aria-describedby={`${idPrefix}-value-hint`}
            className={cn(
              fieldBase,
              fieldBorder(Boolean(errors.value)),
              values.method === 'fixed' ? 'pl-8' : 'pr-9',
            )}
          />
          {values.method === 'percentage' ? (
            <span
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-ink-600"
              aria-hidden
            >
              %
            </span>
          ) : null}
        </div>
        {errors.value ? (
          <p className="mt-1.5 text-xs text-danger" role="alert">
            {errors.value}
          </p>
        ) : null}
        <p id={`${idPrefix}-value-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {valueHint}
        </p>
      </fieldset>

      {/* Allocation method & value — mobile combined control (6501:15820) */}
      <fieldset className="lg:hidden">
        <legend className={labelClass}>Allocation Method &amp; Value</legend>
        <div
          className={cn(
            'flex h-[50px] w-full overflow-hidden rounded-xl border bg-white transition focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20',
            fieldBorder(Boolean(errors.value)),
          )}
        >
          <select
            aria-label="Allocation method"
            disabled={disabled}
            value={values.method}
            onChange={(event) =>
              onChange({ method: event.target.value as 'fixed' | 'percentage', value: '' })
            }
            className="h-full shrink-0 border-r border-[#EDEDED] bg-white pl-3.5 pr-1.5 text-[15px] text-ink-700 focus:outline-none"
          >
            <option value="fixed">Fixed</option>
            <option value="percentage">Percentage</option>
          </select>
          <input
            id={`${idPrefix}-value-mobile`}
            inputMode="decimal"
            autoComplete="off"
            disabled={disabled}
            value={values.value}
            onChange={(event) => onChange({ value: sanitizeValue(event.target.value) })}
            placeholder={values.method === 'fixed' ? 'amount in naira' : 'percentage (%)'}
            aria-label={values.method === 'fixed' ? 'Amount in naira' : 'Percentage of salary'}
            aria-required="true"
            aria-invalid={errors.value ? true : undefined}
            aria-describedby={`${idPrefix}-value-hint-mobile`}
            className="h-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[15px] text-ink-950 placeholder:text-ink-500 focus:outline-none"
          />
        </div>
        {errors.value ? (
          <p className="mt-1.5 text-xs text-danger" role="alert">
            {errors.value}
          </p>
        ) : null}
        <p
          id={`${idPrefix}-value-hint-mobile`}
          className="mt-1.5 text-xs leading-relaxed text-ink-600"
        >
          {valueHint}
        </p>
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal / bottom-sheet chrome                                         */
/* ------------------------------------------------------------------ */

export function RuleFormPanel({
  title,
  subtitle,
  onClose,
  closeLabel = 'Close',
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeLabel?: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-t-[32px] bg-[#FBFBFB] sm:rounded-[20px] sm:bg-white sm:shadow-[0_18px_60px_rgba(0,0,0,0.12)]">
      <div
        className="relative px-6 pb-4 pt-7 text-center lg:pb-5 lg:pt-8"
        style={{
          background:
            'radial-gradient(120% 90% at 80% 0%, #E7E7E7 0%, rgba(231,231,231,0.35) 45%, rgba(255,255,255,0) 75%), linear-gradient(180deg, #F4F4F4 0%, #FFFFFF 100%)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white/70 text-ink-950 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-brand-700 sm:right-5 sm:top-5 sm:bg-transparent lg:right-6 lg:top-6"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        <h2 id="rule-form-title" className="text-[22px] font-semibold leading-7 text-[#101828]">
          {title}
        </h2>
        <p className="mx-auto mt-1 max-w-[360px] text-sm leading-5 text-[#475467]">{subtitle}</p>
      </div>
      <div className="px-4 pb-6 pt-5 sm:px-6">{children}</div>
      <div className="border-t border-line px-4 py-4 sm:px-6 sm:py-5">{footer}</div>
    </div>
  );
}

export function RuleFormOverlay({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  closeLabel = 'Close',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4"
      role="presentation"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rule-form-title"
        tabIndex={-1}
        className="animate-pop-in relative max-h-[94vh] w-full max-w-[678px] overflow-y-auto focus:outline-none sm:max-h-[90vh]"
      >
        <RuleFormPanel
          title={title}
          subtitle={subtitle}
          onClose={onClose}
          closeLabel={closeLabel}
          footer={footer}
        >
          {children}
        </RuleFormPanel>
      </div>
    </div>
  );
}

/** Full-width primary submit used in the builder (brand-500 per Figma). */
export function BuilderSubmitButton({
  saving,
  children,
  form,
}: {
  saving: boolean;
  children: ReactNode;
  form: string;
}) {
  return (
    <button
      type="submit"
      form={form}
      disabled={saving}
      className="inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-base font-medium text-white transition hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:h-[60px]"
    >
      {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
