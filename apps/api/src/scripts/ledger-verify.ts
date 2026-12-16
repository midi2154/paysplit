import { db, closeDatabase, pingDatabase } from '../db/client.js';
import { verifyLedger } from '../application/ledger-verify.js';

async function main(): Promise<void> {
  if (!(await pingDatabase())) {
    console.error('Database is not reachable. Start it with `npm run db:start` or set DATABASE_URL.');
    process.exit(1);
  }
  const result = await verifyLedger(db);
  console.log('PaySplit ledger verification');
  console.log(`  journal entries : ${result.stats.entries}`);
  console.log(`  ledger lines    : ${result.stats.lines}`);
  console.log(`  debits          : ${result.stats.totalDebits}`);
  console.log(`  credits         : ${result.stats.totalCredits}`);
  console.log(`  users checked   : ${result.stats.usersChecked}`);
  if (result.ok) {
    console.log('RESULT: OK — every entry balances, global debits equal credits, and user funds reconcile.');
  } else {
    console.error(`RESULT: FAILED — ${result.issues.length} issue(s):`);
    for (const issue of result.issues) {
      console.error(`  [${issue.code}] ${issue.message}`);
      if (issue.details) console.error(`    ${JSON.stringify(issue.details)}`);
    }
  }
  await closeDatabase();
  process.exit(result.ok ? 0 : 1);
}

main().catch(async (error) => {
  console.error(error);
  await closeDatabase().catch(() => undefined);
  process.exit(1);
});
