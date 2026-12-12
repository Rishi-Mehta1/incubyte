import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createShutdownHandler } from './lib/shutdown';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
});

const shutdown = createShutdownHandler(server, () => prisma.$disconnect());

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
