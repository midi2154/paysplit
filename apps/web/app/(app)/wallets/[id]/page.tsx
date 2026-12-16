'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  ListTree,
  Pencil,
  Target,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import { CATEGORY_LABELS, WALLET_CATEGORIES, formatBps, formatMinor, parseAmountToMinor } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe, useTransactions, useWallet } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { TransactionRow } from '@/components/transaction-row';
import {
  Button,
  ButtonLink,
  Card,
  Dialog,
  ErrorState,
  Field,
  InfoRow,
  Input,
  MoneyInput,
  PageHeader,
  PageSkeleton,
  Progress,
  SectionHeading,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui';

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
    setEditTarget(wallet.targetAmount ? formatMinor(wallet.targetAmount, { symbol: false, grouping: false }) : '');
    setEditDescription(wallet.description ?? '');
  }, [wallet]);

  if (walletQuery.isLoading) return <PageSkeleton />;
  if (walletQuery.isError || !wallet) return <ErrorState onRetry={() => walletQuery.refetch()} />;

  const balance = BigInt(wallet.balance);
  const kycApproved = me.data?.kyc.status === 'approved';
  const accountActive = me.data?.salaryAccount?.status === 'active';
  const canMove = kycApproved && accountActive && balance > 0n;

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
      toast({ kind: 'success', title: 'Moved to salary account', description: `${formatMinor(minor)} is available in your salary account.` });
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
      toast({ kind: 'success', title: 'Wallet removed', description: 'History and past executions are retained.' });
      router.push('/wallets');
    } catch (err) {
      setError(errorMessage(err));
      setWorking(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/wallets" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
        <ArrowLeft className="h-4 w-4" /> Wallets
      </Link>
      <PageHeader
        eyebrow={CATEGORY_LABELS[wallet.category] ?? wallet.category}
        title={wallet.name}
        description={wallet.description ?? 'Internal savings wallet with ledger-derived balance.'}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)} icon={<Pencil className="h-4 w-4" />}>
              Edit
            </Button>
            {wallet.rule ? (
              <ButtonLink href={`/rules/${wallet.rule.id}`} variant="secondary" icon={<ListTree className="h-4 w-4" />}>
                Reconfigure rule
              </ButtonLink>
            ) : (
              <ButtonLink
                href={`/rules/new?destinationType=wallet&destinationId=${wallet.id}`}
                icon={<ListTree className="h-4 w-4" />}
              >
                Create rule
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="bg-hero-glow p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-brand-200">
                  <WalletIcon className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.14em]">Available balance</span>
                </div>
                <StatusBadge status={wallet.archivedAt ? 'deleted' : 'active'} />
              </div>
              <p className="mt-3 text-4xl font-semibold tabular-nums tracking-tight">{formatMinor(wallet.balance)}</p>
              {wallet.targetAmount ? (
                <div className="mt-5 max-w-sm">
                  <Progress
                    value={BigInt(wallet.balance)}
                    max={BigInt(wallet.targetAmount)}
                    label={`Target ${formatMinor(wallet.targetAmount)}`}
                  />
                  <p className="mt-1.5 text-[11px] text-white/50">
                    The target is informational. It does not lock funds or change split execution.
                  </p>
                </div>
              ) : (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/50">
                  <Target className="h-3.5 w-3.5" /> No target set
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  className="bg-white text-ink-950 hover:bg-white/90"
                  size="sm"
                  onClick={() => setMoveOpen(true)}
                  disabled={!canMove}
                  icon={<ArrowDownLeft className="h-4 w-4" />}
                >
                  Move to salary account
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="border-white/20 bg-white/10 text-white hover:bg-white/15"
                  onClick={() => setArchiveOpen(true)}
                  disabled={balance > 0n}
                  icon={<Trash2 className="h-4 w-4" />}
                >
                  Remove wallet
                </Button>
              </div>
              {!canMove && balance > 0n ? (
                <p className="mt-2 text-[11px] text-white/50">
                  {!kycApproved
                    ? 'Verify your identity to move funds.'
                    : !accountActive
                      ? 'Activate your salary account to move funds.'
                      : ''}
                </p>
              ) : null}
            </div>
            <div className="p-5">
              <dl>
                <InfoRow label="Total allocated" value={<span className="tabular-nums">{formatMinor(wallet.totalAllocated)}</span>} />
                <InfoRow label="Moved to salary account" value={<span className="tabular-nums">{formatMinor(wallet.totalMovedToSalary)}</span>} />
                <InfoRow label="Pending / unavailable" value={<span className="tabular-nums">{formatMinor(wallet.pendingAmount)}</span>} />
                <InfoRow
                  label="Linked rule"
                  value={
                    wallet.rule ? (
                      <Link href={`/rules/${wallet.rule.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
                        {wallet.rule.name} <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      'None'
                    )
                  }
                />
              </dl>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading
              title="Wallet activity"
              action={
                <Link href={`/transactions?walletId=${wallet.id}`} className="link text-sm">
                  View all
                </Link>
              }
            />
            {transactions.isLoading ? (
              <div className="mt-4 space-y-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="skeleton h-14" />
                ))}
              </div>
            ) : transactions.data?.items.length ? (
              <div className="mt-2 divide-y divide-ink-950/5">
                {transactions.data.items.map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                No wallet activity yet. Allocations and moves to your salary account will appear here.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {wallet.rule ? (
            <Card className="p-5">
              <SectionHeading title="Split rule" description="Only active rules run on a salary split." />
              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-600">Name</span>
                  <span className="font-medium">{wallet.rule.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Allocation</span>
                  <span className="font-medium">
                    {wallet.rule.method === 'fixed'
                      ? formatMinor(wallet.rule.value)
                      : formatBps(Number(wallet.rule.value))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Priority</span>
                  <span className="font-medium">{wallet.rule.priority}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-600">Status</span>
                  <StatusBadge status={wallet.rule.status} />
                </div>
              </div>
              <ButtonLink href={`/rules/${wallet.rule.id}`} variant="secondary" size="sm" className="mt-4 w-full">
                Open rule
              </ButtonLink>
            </Card>
          ) : (
            <Card className="p-5">
              <p className="text-sm font-semibold">No split rule yet</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                This wallet will not receive salary until a rule is created and activated.
              </p>
              <ButtonLink
                href={`/rules/new?destinationType=wallet&destinationId=${wallet.id}`}
                size="sm"
                className="mt-4"
              >
                Create split rule
              </ButtonLink>
            </Card>
          )}
          <Card className="p-5 text-xs leading-relaxed text-ink-600">
            <p className="text-sm font-semibold text-ink-900">How the balance works</p>
            <p className="mt-2">
              Balances are derived from the double-entry ledger, not a mutable column. A wallet can only
              be removed when its balance is zero and it has no pending transaction. History is retained.
            </p>
          </Card>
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
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        <Field label="Amount" htmlFor="move-amount" hint={`Available ${formatMinor(balance)}`}>
          <MoneyInput id="move-amount" value={amount} onChange={setAmount} autoFocus />
        </Field>
        <div className="mt-3 flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setAmount(formatMinor(balance, { symbol: false, grouping: false }))}>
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
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        <div className="space-y-4">
          <Field label="Wallet name" htmlFor="edit-name">
            <Input id="edit-name" value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={80} />
          </Field>
          <Field label="Category" htmlFor="edit-category">
            <Select id="edit-category" value={editCategory} onChange={(event) => setEditCategory(event.target.value)}>
              {WALLET_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value] ?? value}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Target amount" htmlFor="edit-target" optional hint="Leave blank to remove the target.">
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
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            Move the balance to your salary account before removing this wallet.
          </div>
        ) : (
          <p className="text-sm text-ink-600">This wallet has a zero balance and no pending transfers.</p>
        )}
      </Dialog>
    </div>
  );
}
