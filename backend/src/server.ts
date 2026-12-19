import type { Server } from 'node:http';
import { app } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { startCronJobs, stopCronJobs } from './jobs/index.js';

async function main(): Promise<void> {
  await connectDB();
  await startCronJobs();

  const server: Server = app.listen(env.PORT, () => {
    console.log(`[server] ROMA API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string): void => {
    console.log(`[server] ${signal} received - shutting down`);
    stopCronJobs();
    server.close(() => {
      void disconnectDB()
        .catch((error: unknown) => console.error('[server] DB disconnect failed', error))
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled rejection', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[server] Uncaught exception', error);
  process.exit(1);
});

main().catch((error: unknown) => {
  console.error('[server] Failed to start:', error);
  process.exit(1);
});
