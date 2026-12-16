import PDFDocument from 'pdfkit';
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import type { Statement, StatementRow, Transaction, TransactionQuery } from '@paysplit/shared';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS, formatMinor } from '@paysplit/shared';
import { db } from '../db/client.js';
import { transactions, users } from '../db/schema.js';
import { Errors } from './errors.js';
import { LedgerService } from './ledger-service.js';
import { transactionDto } from './dto.js';
import { maskEmail } from '../logger.js';

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** Prevent spreadsheet formula injection from user-controlled destination names. */
function csvCell(value: string): string {
  const text = String(value);
  return csvEscape(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
}

function renderPdf(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Producer: 'PaySplit' } });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      build(doc);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

function pdfMoney(value: string | bigint | number | null | undefined): string {
  if (value === null || value === undefined) return 'NGN —';
  return `NGN ${formatMinor(value, { symbol: false })}`;
}

function formatDate(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Lagos',
  }).format(date);
}

export class TransactionService {
  constructor(private readonly ledger: LedgerService = new LedgerService()) {}

  async list(
    userId: string,
    query: TransactionQuery,
  ): Promise<{ items: Transaction[]; nextCursor: string | null }> {
    const conditions = [eq(transactions.userId, userId)];
    if (query.type) conditions.push(eq(transactions.type, query.type));
    if (query.status) conditions.push(eq(transactions.status, query.status));
    if (query.walletId) conditions.push(eq(transactions.walletId, query.walletId));
    if (query.beneficiaryId) conditions.push(eq(transactions.beneficiaryId, query.beneficiaryId));
    if (query.executionId) conditions.push(eq(transactions.executionId, query.executionId));
    if (query.from) conditions.push(gte(transactions.createdAt, new Date(`${query.from}T00:00:00.000Z`)));
    if (query.to) conditions.push(lte(transactions.createdAt, new Date(`${query.to}T23:59:59.999Z`)));
    if (query.search) {
      const term = `%${query.search.replace(/[%_]/g, '')}%`;
      conditions.push(
        or(ilike(transactions.description, term), ilike(transactions.reference, term))!,
      );
    }
    if (query.cursor) {
      const [timestamp, id] = Buffer.from(query.cursor, 'base64url').toString('utf8').split('|');
      if (timestamp && id) {
        conditions.push(
          sql`(${transactions.createdAt} < ${timestamp} or (${transactions.createdAt} = ${timestamp} and ${transactions.id} < ${id}))`,
        );
      }
    }
    const rows = await db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.createdAt))
      .limit(query.limit + 1);
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page[page.length - 1];
    return {
      items: page.map(transactionDto),
      nextCursor:
        hasMore && last
          ? Buffer.from(`${last.createdAt.toISOString()}|${last.id}`).toString('base64url')
          : null,
    };
  }

  async get(userId: string, id: string): Promise<Transaction> {
    const [row] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .limit(1);
    if (!row) throw Errors.notFound('Transaction');
    return transactionDto(row);
  }

  async receiptPdf(userId: string, id: string): Promise<{ buffer: Buffer; filename: string }> {
    const [row] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .limit(1);
    if (!row) throw Errors.notFound('Transaction');
    if (row.status !== 'success') {
      throw Errors.validation('Receipts are available only for successful transactions');
    }
    const [user] = await db
      .select({ email: users.email, firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const buffer = await renderPdf((doc) => {
      doc.fillColor('#0b1a16').fontSize(22).text('PaySplit', { continued: false });
      doc.moveDown(0.2);
      doc.fillColor('#6b7b75').fontSize(10).text('Transaction receipt');
      doc.moveDown(1.4);
      doc.fillColor('#0b1a16').fontSize(28).text(pdfMoney(row.amountMinor));
      doc.moveDown(0.4);
      doc.fillColor('#0b1a16').fontSize(12).text(TRANSACTION_TYPE_LABELS[row.type as keyof typeof TRANSACTION_TYPE_LABELS]);
      doc.moveDown(1.2);
      const rows: Array<[string, string]> = [
        ['Reference', row.reference],
        ['Status', TRANSACTION_STATUS_LABELS[row.status as keyof typeof TRANSACTION_STATUS_LABELS]],
        ['Date', formatDate(row.createdAt)],
        ['Source', row.source],
        ['Destination', row.destination],
        ['Fees', pdfMoney(row.feeMinor)],
        ['Provider reference', row.providerRef ?? '—'],
        ['Account holder', `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()],
        ['Account email', maskEmail(user?.email ?? '')],
      ];
      for (const [label, value] of rows) {
        const y = doc.y;
        doc.fillColor('#6b7b75').fontSize(10).text(label, 48, y, { width: 180 });
        doc.fillColor('#0b1a16').fontSize(10).text(value, 240, y, { width: 300 });
        doc.moveDown(0.55);
      }
      doc.moveDown(1.5);
      doc
        .fillColor('#6b7b75')
        .fontSize(9)
        .text(
          'PaySplit sandbox receipt. No real money moved. This receipt reflects the authoritative ledger-backed transaction record.',
          48,
          doc.y,
          { width: 500 },
        );
    });
    return { buffer, filename: `paysplit-receipt-${row.reference}.pdf` };
  }

  async statement(
    userId: string,
    from: string,
    to: string,
  ): Promise<Statement> {
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const toDate = new Date(`${to}T23:59:59.999Z`);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      throw Errors.validation('Invalid statement period');
    }
    if (fromDate > toDate) throw Errors.validation('The start date is after the end date');
    const rows = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.createdAt, fromDate),
          lte(transactions.createdAt, toDate),
        ),
      )
      .orderBy(asc(transactions.createdAt));
    const openingBalance = await this.ledger.salaryBalanceAt(db, userId, fromDate);
    const closingBalance = await this.ledger.salaryBalanceAt(
      db,
      userId,
      new Date(toDate.getTime() + 1),
    );
    let totalSalaryReceived = 0n;
    let totalAllocatedToWallets = 0n;
    let totalTransferredToBeneficiaries = 0n;
    let totalMovedToSalary = 0n;
    const statementRows: StatementRow[] = rows.map((row) => {
      if (row.status === 'success') {
        if (row.type === 'salary_in') totalSalaryReceived += row.amountMinor;
        if (row.type === 'wallet_allocation') totalAllocatedToWallets += row.amountMinor;
        if (row.type === 'beneficiary_transfer')
          totalTransferredToBeneficiaries += row.amountMinor;
        if (row.type === 'wallet_to_salary') totalMovedToSalary += row.amountMinor;
      }
      return {
        date: row.createdAt.toISOString(),
        reference: row.reference,
        type: row.type as StatementRow['type'],
        description: row.description,
        source: row.source,
        destination: row.destination,
        amount: row.amountMinor.toString(),
        fee: row.feeMinor.toString(),
        currency: row.currency,
        status: row.status as StatementRow['status'],
        providerRef: row.providerRef,
      };
    });
    return {
      from,
      to,
      openingBalance: openingBalance.toString(),
      closingBalance: closingBalance.toString(),
      totalSalaryReceived: totalSalaryReceived.toString(),
      totalAllocatedToWallets: totalAllocatedToWallets.toString(),
      totalTransferredToBeneficiaries: totalTransferredToBeneficiaries.toString(),
      totalMovedToSalary: totalMovedToSalary.toString(),
      rows: statementRows,
    };
  }

  statementCsv(statement: Statement): string {
    const header = [
      'Date',
      'Reference',
      'Type',
      'Description',
      'Source',
      'Destination',
      'Amount (NGN)',
      'Fee (NGN)',
      'Status',
      'Provider reference',
    ];
    const lines = [header.map(csvEscape).join(',')];
    for (const row of statement.rows) {
      lines.push(
        [
          formatDate(row.date),
          row.reference,
          TRANSACTION_TYPE_LABELS[row.type],
          row.description,
          row.source,
          row.destination,
          formatMinor(row.amount, { symbol: false, grouping: false }),
          formatMinor(row.fee, { symbol: false, grouping: false }),
          TRANSACTION_STATUS_LABELS[row.status],
          row.providerRef ?? '',
        ]
          .map((value) => csvCell(String(value)))
          .join(','),
      );
    }
    lines.push('');
    lines.push(
      [
        'Opening salary balance',
        '',
        '',
        '',
        '',
        '',
        formatMinor(statement.openingBalance, { symbol: false, grouping: false }),
        '',
        '',
        '',
      ]
        .map((v) => csvEscape(String(v)))
        .join(','),
    );
    lines.push(
      [
        'Closing salary balance',
        '',
        '',
        '',
        '',
        '',
        formatMinor(statement.closingBalance, { symbol: false, grouping: false }),
        '',
        '',
        '',
      ]
        .map((v) => csvEscape(String(v)))
        .join(','),
    );
    return lines.join('\n');
  }

  async statementPdf(userId: string, from: string, to: string): Promise<Buffer> {
    const statement = await this.statement(userId, from, to);
    const [user] = await db
      .select({ firstName: users.firstName, lastName: users.lastName, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return renderPdf((doc) => {
      doc.fillColor('#0b1a16').fontSize(22).text('PaySplit account statement');
      doc.moveDown(0.2);
      doc
        .fillColor('#6b7b75')
        .fontSize(10)
        .text(`${user?.firstName ?? ''} ${user?.lastName ?? ''} · ${maskEmail(user?.email ?? '')}`);
      doc.text(`Period: ${from} to ${to}`);
      doc.moveDown(1);
      doc
        .fillColor('#0b1a16')
        .fontSize(10)
        .text(
          `Opening salary balance: ${pdfMoney(statement.openingBalance)}    Closing salary balance: ${pdfMoney(statement.closingBalance)}`,
        );
      doc.text(
        `Salary received: ${pdfMoney(statement.totalSalaryReceived)}   Allocated to wallets: ${pdfMoney(statement.totalAllocatedToWallets)}   Beneficiary transfers: ${pdfMoney(statement.totalTransferredToBeneficiaries)}   Moved to salary: ${pdfMoney(statement.totalMovedToSalary)}`,
      );
      doc.moveDown(1);
      const headers = ['Date', 'Reference', 'Type', 'Amount', 'Status'];
      const widths = [95, 130, 110, 90, 75];
      let y = doc.y;
      doc.fontSize(9).fillColor('#6b7b75');
      headers.forEach((header, i) =>
        doc.text(header, 48 + widths.slice(0, i).reduce((a, b) => a + b, 0), y, {
          width: widths[i],
        }),
      );
      y += 14;
      doc.fillColor('#0b1a16');
      for (const row of statement.rows) {
        if (y > 760) {
          doc.addPage();
          y = 48;
        }
        const cells = [
          formatDate(row.date).slice(0, 17),
          row.reference.slice(0, 24),
          TRANSACTION_TYPE_LABELS[row.type].slice(0, 22),
          pdfMoney(row.amount),
          TRANSACTION_STATUS_LABELS[row.status].slice(0, 16),
        ];
        cells.forEach((cell, i) =>
          doc.text(cell, 48 + widths.slice(0, i).reduce((a, b) => a + b, 0), y, {
            width: widths[i],
          }),
        );
        y += 16;
      }
      doc
        .fillColor('#6b7b75')
        .fontSize(8)
        .text(
          'Generated by PaySplit. Totals reconcile with the underlying ledger-backed transaction records.',
          48,
          790,
          { width: 500 },
        );
    });
  }
}
