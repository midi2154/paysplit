import type { Container } from './container.js';
import { config } from './config.js';
import { logger } from './logger.js';

/** In-process worker for the Postgres job table and email outbox. */
export class BackgroundWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly container: Container) {}

  start(): void {
    if (!config.workerEnabled || this.timer) return;
    logger.info({ intervalMs: config.workerIntervalMs }, 'background worker started');
    this.timer = setInterval(() => {
      void this.tick();
    }, config.workerIntervalMs);
    this.timer.unref?.();
    void this.tick();
  }

  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.container.runner.run(25);
      await this.container.emails.processOutbox(50);
    } catch (error) {
      logger.error({ err: error }, 'background worker tick failed');
    } finally {
      this.running = false;
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
