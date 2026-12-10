import { prisma } from './config/database';
import { env } from './config/env';
import { app } from './app';

const start = async (): Promise<void> => {
  await prisma.$connect();
  const server = app.listen(env.PORT, () => {
    console.log(`TaskFlow API running on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string): void => {
    console.log(`${signal} received, shutting down gracefully`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

start().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
