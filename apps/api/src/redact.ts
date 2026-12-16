/**
 * Redact likely PII from third-party messages before storing, logging or returning them.
 * We never need a provider's echoed account number or email to explain an outcome.
 */
export function redactText(value: string): string {
  return value
    .replace(/\b\d{10,}\b/g, (digits) => `${digits.slice(0, 2)}${'*'.repeat(Math.max(4, digits.length - 6))}${digits.slice(-4)}`)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, (email) => {
      const [local, domain] = email.split('@');
      return `${local?.slice(0, 1) ?? ''}***@${domain ?? ''}`;
    });
}
