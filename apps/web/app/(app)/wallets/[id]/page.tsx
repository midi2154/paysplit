'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  Pencil,
  Target,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  WALLET_CATEGORIES,
  formatMinor,
  parseAmountToMinor,
  type Wallet,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe, useTransactions, useWallet } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  Input,
  MoneyInput,
  PageSkeleton,
  Select,
  StatusBadge,
  Textarea,
  cn,
} from '@/components/ui';
import { DesktopPageHeading } from '@/components/destinations/desktop-heading';
import { MobileDetailHeader, MobileMoreMenu } from '@/components/destinations/mobile-detail-header';
import { DesktopActivityPanel, MobileActivityList } from '@/components/destinations/activity';
import { DesktopLinkedRuleCard, MobileLinkedRuleCard } from '@/components/destinations/rule-card';
import { TargetProgressBar } from '@/components/destinations/wallet-card';
import { formatMoney, progressPercent } from '@/components/destinations/wallet-visual';

function DesktopMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex min-h-[168px] flex-col rounded-[20px] border border-brand-50 bg-gradient-to-b from-[#EAF6FF] to-transparent p-5">
      <p className="text-base text-ink-950">{label}</p>
      <p className="mt-6 font-display text-[36px] font-bold leading-none tabular-nums text-ink-950">
        {value}
      </p>
      <p className="mt-3 text-sm text-ink-600">{hint}</p>
    </div>
  );
}

function DesktopGoalCard({ wallet }: { wallet: Wallet }) {
  return (
    <div className="flex min-h-[168px] flex-col rounded-[20px] border border-brand-50 bg-gradient-to-b from-[#EAF6FF] to-transparent p-5">
      <p className="text-base text-ink-950">Goal Progress Target</p>
      {wallet.targetAmount ? (
        <div className="mt-auto">
          <div className="flex items-center justify-between gap-4">
            <span className="truncate text-xs font-medium text-ink-600">
              Target: {formatMoney(wallet.targetAmount)}
            </span>
            <span className="text-xs font-semibold text-ink-950">
              {progressPercent(wallet.balance, wallet.targetAmount)}%
            </span>
          </div>
          <div className="mt-2">
            <TargetProgressBar
              balance={wallet.balance}
              target={wallet.targetAmount}
              size="md"
            />
          </div>
        </div>
      ) : (
        <p className="mt-auto inline-flex items-center gap-1.5 text-sm text-ink-600">
          <Target className="h-4 w-4" aria-hidden /> No target set
        </p>
      )}
    </div>
  );
}

function MobileMetricCard({
  label,
  value,
  hint,
  wide,
}: {
  label: string;
  value: string;
  hint: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-h-[137px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-brand-100 bg-gradient-to-b from-[#EAF6FF] to-white p-4',
        wide ? 'w-[336px]' : 'w-[297px]',
      )}
    >
      <p className="text-sm text-ink-950">{label}</p>
      <div>
        <p className="font-display text-[36px] font-bold leading-none tabular-nums text-ink-950">
          {value}
        </p>
        <p className="mt-3 text-xs text-ink-600">{hint}</p>
      </div>
    </div>
  );
}

function MobileGoalCard({ wallet }: { wallet: Wallet }) {
  return (
    <div className="flex min-h-[137px] w-[297px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-brand-100 bg-gradient-to-b from-[#EAF6FF] to-white p-4">
      <p className="text-sm text-ink-950">Goal Progress Target</p>
      {wallet.targetAmount ? (
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-xs font-medium text-ink-600">
              Target: {formatMoney(wallet.targetAmount)}
            </span>
            <span className="text-xs font-semibold text-ink-950">
              {progressPercent(wallet.balance, wallet.targetAmount)}%
            </span>
          </div>
          <div className="mt-1.5">
            <TargetProgressBar
              balance={wallet.balance}
              target={wallet.targetAmount}
              size="sm"
            />
          </div>
        </div>
      ) : (
        <p className="inline-flex items-center gap-1.5 text-xs text-ink-600">
          <Target className="h-3.5 w-3.5" aria-hidden /> No target set
        </p>
      )}
    </div>
  );
}

export default function WalletDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const walletQuery = useWallet(id);
  const me = useMe();
  const transactions = useTransactions({ walletId: id, limit: 10 });
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const [moveOpen, setMoveOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('savings');
  const [editTarget, setEditTarget] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const wallet = walletQuery.data;
  useEffect(() => {
    if (!wallet) return;
    setEditName(wallet.name);
    setEditCategory(wallet.category);
    setEditTarget(
      wallet.targetAmount ? formatMinor(wallet.targetAmount, { symbol: false, grouping: false }) : '',
    );
    setEditDescription(wallet.description ?? '');
  }, [wallet]);

  if (walletQuery.isLoading) return <PageSkeleton />;
  if (walletQuery.isError || !wallet) return <ErrorState onRetry={() => walletQuery.refetch()} />;

  const balance = BigInt(wallet.balance);
  const kycApproved = me.data?.kyc.status === 'approved';
  const accountActive = me.data?.salaryAccount?.status === 'active';
  const canMove = kycApproved && accountActive && balance > 0n;
  const canRemove = balance === 0n;
  const transactionItems = transactions.data?.items ?? [];
  const createRuleHref = `/rules/new?destinationType=wallet&destinationId=${wallet.id}`;

  const openMove = () => {
    setError(null);
    setMoveOpen(true);
  };
  const openEdit = () => {
    setError(null);
    setEditOpen(true);
  };
  const openArchive = () => {
    setError(null);
    setArchiveOpen(true);
  };

  const move = async () => {
    setError(null);
    let minor: bigint;
    try {
      minor = parseAmountToMinor(amount);
    } catch {
      setError('Enter a valid amount.');
      return;
    }
    if (minor <= 0n) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (minor > balance) {
      setError(`Amount exceeds the wallet balance (${formatMinor(balance)}).`);
      return;
    }
    setWorking(true);
    try {
      await api.wallets.moveToSalary(id, minor.toString());
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Moved to salary account',
        description: `${formatMinor(minor)} is available in your salary account.`,
      });
      setMoveOpen(false);
      setAmount('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const saveEdit = async () => {
    setError(null);
    if (!editName.trim()) {
      setError('Give the wallet a name.');
      return;
    }
    let target: string | undefined;
    if (editTarget.trim()) {
      try {
        target = parseAmountToMinor(editTarget).toString();
      } catch {
        setError('Enter a valid target amount, or clear it.');
        return;
      }
    } else {
      target = '';
    }
    setWorking(true);
    try {
      await api.wallets.update(id, {
        name: editName.trim(),
        category: editCategory,
        targetAmount: target,
        description: editDescription.trim(),
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Wallet updated' });
      setEditOpen(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const archive = async () => {
    setError(null);
    setWorking(true);
    try {
      await api.wallets.archive(id);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Wallet removed',
        description: 'History and past executions are retained.',
      });
      router.push('/wallets');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  const moveDisabledReason = !kycApproved
    ? 'Verify your identity to move funds.'
    : !accountActive
      ? 'Activate your salary account to move funds.'
      : balance === 0n
        ? 'This wallet has no balance to move.'
        : null;

  const removeDisabledReason =
    balance > 0n ? 'Move the balance to your salary account before removing this wallet.' : null;

  return (
    <div>
      {/* Web App design (lg+) */}
      <div className="hidden lg:block">
        <DesktopPageHeading
          title="Destinations"
          crumbs={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Destinations', href: '/wallets' },
            { label: wallet.name },
          ]}
        />

        <div className="rounded-[24px] border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 items-center gap-4">
              <Link
                href="/wallets"
                aria-label="Back to destinations"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-900 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </Link>
              <h2 className="truncate text-xl font-medium text-ink-950">{wallet.name}</h2>
              <StatusBadge status={wallet.archivedAt ? 'deleted' : 'active'} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={openEdit}
                icon={<Pencil className="h-4 w-4" />}
              >
                Edit Wallet
              </Button>
              <Button
                size="sm"
                onClick={openMove}
                disabled={!canMove}
                title={moveDisabledReason ?? undefined}
                icon={<ArrowDownLeft className="h-4 w-4" />}
              >
                Move
              </Button>
              <button
                type="button"
                onClick={openArchive}
                disabled={!canRemove}
                title={removeDisabledReason ?? undefined}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#a93226] transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </button>
            </div>
          </div>

          <div className="grid gap-5 px-4 pb-1 sm:grid-cols-2 xl:grid-cols-4">
            <DesktopMetricCard
              label="Available Balance"
              value={formatMoney(wallet.balance)}
              hint="Available in wallet"
            />
            <DesktopMetricCard
              label="Total Allocated"
              value={formatMoney(wallet.totalAllocated)}
              hint="Cumulative salary split"
            />
            <DesktopMetricCard
              label="Total Moved back"
              value={formatMoney(wallet.totalMovedToSalary)}
              hint="Transferred to main salary"
            />
            <DesktopGoalCard wallet={wallet} />
          </div>

          <p className="mt-3 px-4 text-xs leading-relaxed text-ink-600">
            Pending / unavailable: {formatMoney(wallet.pendingAmount)} · Balances are derived from
            the double-entry ledger, not a mutable column. The target is informational and never
            locks funds.
          </p>

          <div className="mt-5 px-4">
            <DesktopLinkedRuleCard rule={wallet.rule} createHref={createRuleHref} />
          </div>

          <div className="mt-5">
            <DesktopActivityPanel
              title="Wallet Transaction History"
              transactions={transactionItems}
              loading={transactions.isLoading}
              error={transactions.isError}
              onRetry={() => transactions.refetch()}
              viewAllHref={`/transactions?walletId=${wallet.id}`}
              emptyTitle="No wallet activity yet"
              emptyDescription="Allocations and moves to your salary account will appear here."
            />
          </div>
        </div>
      </div>

      {/* App Design (below lg) */}
      <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:hidden">
        <MobileDetailHeader
          title={wallet.name}
          backHref="/wallets"
          menu={
            <MobileMoreMenu
              label={`Actions for ${wallet.name}`}
              items={[
                { label: 'Edit', onSelect: openEdit },
                { label: 'Move', onSelect: openMove, disabled: !canMove },
                { label: 'Delete', onSelect: openArchive, tone: 'danger', disabled: !canRemove },
              ]}
            />
          }
        />

        <div
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
          tabIndex={0}
          role="group"
          aria-label="Wallet balance summary"
        >
          <MobileMetricCard
            label="Available Balance"
            value={formatMoney(wallet.balance)}
            hint="Available in Wallet"
            wide
          />
          <MobileMetricCard
            label="Total Allocated"
            value={formatMoney(wallet.totalAllocated)}
            hint="Cumulative salary split"
          />
          <MobileMetricCard
            label="Total Moved Back"
            value={formatMoney(wallet.totalMovedToSalary)}
            hint="Transferred to main salary"
          />
          <MobileGoalCard wallet={wallet} />
        </div>

        <div className="mt-4">
          <MobileLinkedRuleCard rule={wallet.rule} createHref={createRuleHref} />
        </div>

        {moveDisabledReason && balance > 0n ? (
          <p className="mt-3 rounded-xl border border-line bg-white px-3 py-2 text-xs leading-relaxed text-ink-600">
            {moveDisabledReason}
          </p>
        ) : null}

        <section className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-ink-950">Recent Activity</h2>
            <Link
              href={`/transactions?walletId=${wallet.id}`}
              className="text-sm font-medium text-brand-700 hover:underline"
            >
              See all
            </Link>
          </div>
          <div className="mt-4 rounded-2xl border border-[#e4e4e4]/60 bg-white p-3">
            <MobileActivityList
              transactions={transactionItems}
              loading={transactions.isLoading}
              error={transactions.isError}
              onRetry={() => transactions.refetch()}
              emptyTitle="No wallet activity yet"
              emptyDescription="Allocations and moves to your salary account will appear here."
            />
          </div>
        </section>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#e4e4e4]/60 bg-white p-4 text-xs leading-relaxed text-ink-600">
          <WalletIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          <p>
            Balances are derived from the double-entry ledger. A wallet can only be removed when its
            balance is zero and it has no pending transaction. History is retained.
          </p>
        </div>
      </div>

      <Dialog
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Move to salary account"
        description="This is an internal movement from this wallet to your own salary account. It is not an external transfer."
        footer={
          <>
            <Button variant="secondary" onClick={() => setMoveOpen(false)} disabled={working}>
              Cancel
            </Button>
            <Button onClick={move} loading={working}>
              Confirm move
            </Button>
          </>
        }
      >
        {error ? (
          <p className="mb-3 text-sm text-[#a93226]" role="alert">
            {error}
          </p>
        ) : null}
        <Field label="Amount" htmlFor="move-amount" hint={`Available ${formatMinor(balance)}`}>
          <MoneyInput id="move-amount" value={amount} onChange={setAmount} autoFocus />
        </Field>
        <div className="mt-3 flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAmount(formatMinor(balance, { symbol: false, grouping: false }))}
          >
            Use full balance
          </Button>
        </div>
        <p className="mt-3 rounded-lg bg-mist-50 p-3 text-xs leading-relaxed text-ink-600">
          Fees: none for this internal movement. The transaction will be labelled “Wallet to salary
          account”, not a beneficiary transfer.
        </p>
      </Dialog>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit wallet"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={working}>
              Cancel
            </Button>
            <Button onClick={saveEdit} loading={working}>
              Save changes
            </Button>
          </>
        }
      >
        {error ? (
          <p className="mb-3 text-sm text-[#a93226]" role="alert">
            {error}
          </p>
        ) : null}
        <div className="space-y-4">
          <Field label="Wallet name" htmlFor="edit-name">
            <Input
              id="edit-name"
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
              maxLength={80}
            />
          </Field>
          <Field label="Category" htmlFor="edit-category">
            <Select
              id="edit-category"
              value={editCategory}
              onChange={(event) => setEditCategory(event.target.value)}
            >
              {WALLET_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value] ?? value}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Target amount"
            htmlFor="edit-target"
            optional
            hint="Leave blank to remove the target."
          >
            <MoneyInput id="edit-target" value={editTarget} onChange={setEditTarget} />
          </Field>
          <Field label="Description" htmlFor="edit-description" optional>
            <Textarea
              id="edit-description"
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              maxLength={500}
            />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Remove this wallet?"
        description="The wallet and its linked rule will be removed from future splits. Historical transactions, executions and receipts stay available."
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchiveOpen(false)} disabled={working}>
              Keep wallet
            </Button>
            <Button variant="danger" onClick={archive} loading={working}>
              Remove wallet
            </Button>
          </>
        }
      >
        {balance > 0n ? (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4" aria-hidden />
            Move the balance to your salary account before removing this wallet.
          </div>
        ) : (
          <p className="text-sm text-ink-600">
            This wallet has a zero balance and no pending transfers.
          </p>
        )}
      </Dialog>
    </div>
  );
}
