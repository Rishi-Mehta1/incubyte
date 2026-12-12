import { execSync } from 'child_process';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import { assertTestDatabaseUrl } from './helpers/db';

export default async function globalSetup(): Promise<void> {
  const backendRoot = path.resolve(__dirname, '..');
  dotenv.config({ path: path.join(backendRoot, '.env.test'), override: false });

  const databaseUrl = process.env.DATABASE_URL;
  const dbName = assertTestDatabaseUrl(databaseUrl);

  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Unsafe test database name "${dbName}"`);
  }

  const maintenanceUrl = new URL(databaseUrl!);
  maintenanceUrl.pathname = '/postgres';
  maintenanceUrl.searchParams.set('schema', 'public');

  const adminPrisma = new PrismaClient({
    datasources: { db: { url: maintenanceUrl.toString() } },
  });

  try {
    const existing = await adminPrisma.$queryRaw<Array<{ exists: number }>>`
      SELECT 1 AS exists FROM pg_database WHERE datname = ${dbName}
    `;

    if (existing.length === 0) {
      await adminPrisma.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await adminPrisma.$disconnect();
  }

  execSync('npx prisma migrate deploy', {
    cwd: backendRoot,
    env: process.env,
    stdio: 'pipe',
  });
}
