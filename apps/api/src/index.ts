import { buildApp } from './server.js';
import { config } from './config.js';
import { logger } from './logger.js';
import { closeDatabase } from './db/client.js';
import { BackgroundWorker } from './worker.js';

async function main(): Promise<void> {
  const { app, container } = await buildApp();
  const worker = new BackgroundWorker(container);
  worker.start();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'shutting down');
    worker.stop();
    try {
      await app.close();
      await closeDatabase();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: config.port, host: config.host });
  logger.info(
    { port: config.port, env: config.env, docs: `${config.apiBaseUrl}/docs` },
    'PaySplit API listening',
  );
}

main().catch((error) => {
  logger.fatal({ err: error }, 'failed to start');
  process.exit(1);
});
