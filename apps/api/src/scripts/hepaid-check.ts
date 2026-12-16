import { config } from '../config.js';
import { HePaidClient } from '../adapters/payments/hepaid/client.js';

async function main(): Promise<void> {
  console.log('HePaid configuration check');
  console.log(`  base URL          : ${config.hepaid.baseUrl}`);
  console.log(`  secret key set    : ${Boolean(config.hepaid.secretKey)}`);
  console.log(`  webhook secret set: ${Boolean(config.hepaid.webhookSecret)}`);
  if (!config.hepaid.secretKey) {
    console.error('HEPAID_SECRET_KEY is not set. Add it to .env (never commit it).');
    process.exit(1);
  }
  const client = new HePaidClient({
    baseUrl: config.hepaid.baseUrl,
    secretKey: config.hepaid.secretKey,
    timeoutMs: config.hepaid.timeoutMs,
  });
  const product = await client.request<Record<string, unknown>>({ method: 'GET', path: '/product' });
  console.log('  product           :', JSON.stringify(product));
  const balances = await client.request<Array<Record<string, unknown>>>({
    method: 'GET',
    path: '/balances',
  });
  console.log('  balances          :', JSON.stringify(balances));
  const banks = await client.request<Array<Record<string, unknown>>>({
    method: 'GET',
    path: '/banks',
    query: { currency: 'NGN' },
  });
  console.log(`  banks available   : ${banks.length}`);
  const ngn = balances.find((balance) => balance.currency === 'NGN');
  if (!ngn || Number(ngn.available ?? 0) <= 0) {
    console.warn(
      '  WARNING: the HePaid test balance is zero. Admin pay-ins use the real credit-wallet API and need a funded test balance.',
    );
  }
}

main().catch((error) => {
  console.error('HePaid check failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
