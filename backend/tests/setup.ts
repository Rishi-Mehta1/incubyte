import path from 'path';
import dotenv from 'dotenv';

process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(__dirname, '../.env.test') });

// Guard against accidentally running integration tests against a non-test database.
if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.includes('test')) {
  throw new Error(
    'Tests must run with a test DATABASE_URL (create backend/.env.test from backend/.env.test.example).',
  );
}
