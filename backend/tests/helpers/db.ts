import { prisma } from '../../src/lib/prisma';

/**
 * Extracts and validates the database name from a PostgreSQL connection URL,
 * refusing to proceed unless the database name contains "test".
 */
export function assertTestDatabaseUrl(databaseUrl = process.env.DATABASE_URL): string {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set for tests');
  }

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL');
  }

  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (!dbName || !dbName.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run tests against non-test database "${dbName || '<empty>'}". Database name must contain "test".`,
    );
  }

  return dbName;
}

/**
 * Truncates all domain tables in the active test database.
 */
export async function resetDb(): Promise<void> {
  assertTestDatabaseUrl();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
  );
}
