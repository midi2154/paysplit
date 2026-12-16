import { formatMinor } from '@paysplit/shared';
import { config } from '../config.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title: string, bodyHtml: string, preview: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#eef3f1;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#0b1a16">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f1;padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;padding:32px;box-shadow:0 8px 30px rgba(7,18,15,.08)">
<tr><td style="padding-bottom:8px"><span style="display:inline-block;width:10px;height:10px;border-radius:999px;background:#17a368;margin-right:8px"></span><strong style="font-size:16px;letter-spacing:.02em">PaySplit</strong></td></tr>
<tr><td><h1 style="font-size:22px;line-height:1.3;margin:12px 0 16px">${escapeHtml(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding-top:28px;border-top:1px solid #e6ece9;color:#6b7b75;font-size:12px;line-height:1.6">
PaySplit · Sandbox environment · No real money moves.<br>
This message was sent to you because of activity on your PaySplit account.
</td></tr>
</table></td></tr></table></body></html>`;
}

function paragraph(text: string): string {
  return `<p style="font-size:15px;line-height:1.65;margin:0 0 16px;color:#294039">${escapeHtml(text)}</p>`;
}

function button(label: string, href: string): string {
  return `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#0d8354;color:#fff;text-decoration:none;font-weight:600;padding:13px 22px;border-radius:12px;font-size:15px">${escapeHtml(label)}</a></p>`;
}

function detailTable(rows: Array<[string, string]>): string {
  const body = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 0;color:#6b7b75;font-size:13px">${escapeHtml(label)}</td><td style="padding:8px 0;text-align:right;font-size:14px;font-weight:600">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" style="border-top:1px solid #e6ece9;border-bottom:1px solid #e6ece9;margin:16px 0">${body}</table>`;
}

export interface TemplateResult {
  subject: string;
  html: string;
  text: string;
}

type Data = Record<string, string | number | bigint | null | undefined>;

function money(value: string | bigint | number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return formatMinor(value);
}

export function renderTemplate(template: string, data: Data): TemplateResult {
  const app = config.appBaseUrl;
  switch (template) {
    case 'verify_email': {
      const link = `${app}/verify-email?token=${encodeURIComponent(String(data.token))}`;
      const subject = 'Verify your PaySplit email';
      const html = layout(
        'Verify your email',
        paragraph(`Hi ${String(data.firstName ?? 'there')}, confirm your email address to activate your PaySplit account. This link expires in 24 hours.`) +
          button('Verify email', link) +
          paragraph('If you did not create a PaySplit account, you can ignore this email.'),
        'Confirm your email to activate PaySplit',
      );
      return {
        subject,
        html,
        text: `Hi ${String(data.firstName ?? 'there')},\n\nVerify your PaySplit email (expires in 24 hours):\n${link}\n\nIf you did not create an account, ignore this email.`,
      };
    }
    case 'welcome': {
      const subject = 'Welcome to PaySplit';
      return {
        subject,
        html: layout(
          'Welcome to PaySplit',
          paragraph(`Hi ${String(data.firstName ?? 'there')}, your email is verified. Next, complete your profile and identity verification to unlock salary splitting.`) +
            button('Continue onboarding', `${app}/onboarding`),
          'Your PaySplit account is ready for onboarding',
        ),
        text: `Welcome to PaySplit. Continue onboarding: ${app}/onboarding`,
      };
    }
    case 'password_reset': {
      const link = `${app}/reset-password?token=${encodeURIComponent(String(data.token))}`;
      return {
        subject: 'Reset your PaySplit password',
        html: layout(
          'Reset your password',
          paragraph('Use the button below to choose a new password. This link expires in one hour and can be used once.') +
            button('Reset password', link) +
            paragraph('If you did not request this, no action is needed — your password has not changed.'),
          'Reset your PaySplit password',
        ),
        text: `Reset your PaySplit password (expires in 1 hour):\n${link}\n\nIf you did not request this, ignore this email.`,
      };
    }
    case 'password_changed': {
      return {
        subject: 'Your PaySplit password changed',
        html: layout(
          'Your password was changed',
          paragraph('Your PaySplit password was changed successfully. If this was not you, reset your password immediately and contact support.'),
          'Security alert: password changed',
        ),
        text: 'Your PaySplit password was changed. If this was not you, reset it immediately.',
      };
    }
    case 'new_login': {
      return {
        subject: 'New sign-in to PaySplit',
        html: layout(
          'New sign-in',
          paragraph('We noticed a new sign-in to your PaySplit account.') +
            detailTable([
              ['Time', String(data.time ?? '')],
              ['Device', String(data.device ?? 'Unknown')],
            ]) +
            paragraph('If this was you, no action is needed. If not, reset your password and contact support.'),
          'New sign-in to your PaySplit account',
        ),
        text: `New sign-in to PaySplit at ${String(data.time ?? '')} from ${String(data.device ?? 'unknown device')}.`,
      };
    }
    case 'kyc_approved': {
      return {
        subject: 'Your identity is verified',
        html: layout(
          'Identity verified',
          paragraph('Your identity verification is approved. Your dedicated salary account is being prepared and will appear on your dashboard shortly.') +
            button('Open dashboard', `${app}/dashboard`),
          'Your PaySplit identity verification is approved',
        ),
        text: `Your identity verification is approved. Open PaySplit: ${app}/dashboard`,
      };
    }
    case 'kyc_action_required': {
      return {
        subject: 'Action needed to finish verification',
        html: layout(
          'Verification needs your attention',
          paragraph(String(data.reason ?? 'We could not complete your verification.')) +
            button('Try again', `${app}/onboarding/kyc`),
          'Action required for your PaySplit verification',
        ),
        text: `Verification needs your attention: ${String(data.reason ?? '')}. Try again: ${app}/onboarding/kyc`,
      };
    }
    case 'kyc_rejected': {
      return {
        subject: 'Your verification was not approved',
        html: layout(
          'Verification not approved',
          paragraph(String(data.reason ?? 'Your identity verification was not approved.')) +
            button('Review verification', `${app}/onboarding/kyc`),
          'Your PaySplit verification result',
        ),
        text: `Your verification was not approved: ${String(data.reason ?? '')}. Review: ${app}/onboarding/kyc`,
      };
    }
    case 'salary_received': {
      return {
        subject: 'Salary received',
        html: layout(
          'Salary received',
          paragraph('Your salary has been confirmed and is available in your PaySplit collection account.') +
            detailTable([
              ['Amount', money(data.amount)],
              ['Reference', String(data.reference ?? '')],
            ]) +
            paragraph('We are processing your active split rules and will update you on the outcome.'),
          'Salary received in your PaySplit account',
        ),
        text: `Salary received: ${money(data.amount)} (${String(data.reference ?? '')}). We are processing your split rules.`,
      };
    }
    case 'split_executed': {
      const partial = String(data.status) !== 'successful';
      return {
        subject: partial ? 'Your salary split is partially completed' : 'Your salary split is complete',
        html: layout(
          partial ? 'Split partially completed' : 'Split complete',
          paragraph(
            partial
              ? 'We processed your salary split. One or more rules could not be fully completed — see the breakdown in PaySplit.'
              : 'We processed your salary split successfully.',
          ) +
            detailTable([
              ['Salary', money(data.salary)],
              ['Allocated', money(data.allocated)],
              ['To wallets', money(data.wallets)],
              ['To beneficiaries', money(data.beneficiaries)],
              ['Remaining in salary account', money(data.remainder)],
            ]) +
            button('View split', `${app}/splits/${String(data.executionId ?? '')}`),
          'Your PaySplit split outcome',
        ),
        text: `Split ${String(data.status)}. Salary ${money(data.salary)}, allocated ${money(data.allocated)}, remaining ${money(data.remainder)}. View: ${app}/splits/${String(data.executionId ?? '')}`,
      };
    }
    case 'receipt': {
      return {
        subject: `Receipt ${String(data.reference ?? '')}`,
        html: layout(
          'Transfer receipt',
          paragraph('Your beneficiary transfer was successful.') +
            detailTable([
              ['Reference', String(data.reference ?? '')],
              ['Amount', money(data.amount)],
              ['Fee', money(data.fee)],
              ['To', String(data.destination ?? '')],
              ['Date', String(data.date ?? '')],
            ]) +
            button('View transaction', `${app}/transactions/${String(data.transactionId ?? '')}`),
          'Your PaySplit transfer receipt',
        ),
        text: `Receipt ${String(data.reference ?? '')}: ${money(data.amount)} to ${String(data.destination ?? '')} on ${String(data.date ?? '')}.`,
      };
    }
    case 'transfer_failed': {
      return {
        subject: 'A beneficiary transfer failed',
        html: layout(
          'Transfer failed',
          paragraph('A beneficiary transfer could not be completed and the funds have returned to your salary account.') +
            detailTable([
              ['Amount', money(data.amount)],
              ['To', String(data.destination ?? '')],
              ['Reason', String(data.reason ?? 'Provider declined the transfer')],
            ]) +
            button('View details', `${app}/transactions/${String(data.transactionId ?? '')}`),
          'A PaySplit transfer failed',
        ),
        text: `Transfer failed: ${money(data.amount)} to ${String(data.destination ?? '')}. Reason: ${String(data.reason ?? '')}. Funds returned to your salary account.`,
      };
    }
    case 'upcoming_split': {
      return {
        subject: 'Your expected salary date is coming up',
        html: layout(
          'Expected salary date',
          paragraph(`Your expected salary date is ${String(data.date ?? '')}. If your salary arrives, PaySplit will run your active rules automatically. This date is an estimate and does not trigger a split.`),
          'Upcoming expected salary date',
        ),
        text: `Your expected salary date is ${String(data.date ?? '')}. This is an estimate, not a confirmed payment.`,
      };
    }
    case 'monthly_summary': {
      const month = String(data.month ?? 'last month');
      return {
        subject: `Your ${month} PaySplit summary`,
        html: layout(
          `${month} summary`,
          paragraph('Here is what happened on PaySplit last month.') +
            detailTable([
              ['Salary received', money(data.salary)],
              ['Saved to wallets', money(data.wallets)],
              ['Sent to beneficiaries', money(data.beneficiaries)],
              ['Successful transfers', String(data.transfers ?? 0)],
              ['Failed or reversed transfers', String(data.transfersFailed ?? 0)],
              ['Left unallocated after splits', money(data.remainder)],
            ]) +
            button('View transactions', `${app}/transactions`),
          `Your ${month} PaySplit summary`,
        ),
        text: `${month} summary — salary ${money(data.salary)}, wallets ${money(
          data.wallets,
        )}, beneficiaries ${money(data.beneficiaries)}, ${String(data.transfers ?? 0)} successful transfers, remaining ${money(
          data.remainder,
        )}.`,
      };
    }
    case 'limit_exceeded': {
      return {
        subject: 'Your salary split is waiting on your limits',
        html: layout(
          'Split held by your account limits',
          paragraph('Your salary arrived, but the active split rules exceed your current disbursement limits. No money was moved; it remains in your collection account.') +
            detailTable([
              ['Salary', money(data.amount)],
              ['Reason', String(data.reason ?? '')],
            ]) +
            button('Review rules and limits', `${app}/settings`),
          'Your salary split was held by account limits',
        ),
        text: `Your salary arrived but the split exceeded your limits: ${String(data.reason ?? '')}. No money moved; it remains in your collection account. Review: ${app}/settings`,
      };
    }
    default:
      return {
        subject: 'PaySplit notification',
        html: layout('PaySplit', paragraph('You have a new notification in PaySplit.'), 'PaySplit notification'),
        text: 'You have a new notification in PaySplit.',
      };
  }
}
