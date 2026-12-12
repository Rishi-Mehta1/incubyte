import { spawnSync } from 'child_process';
import path from 'path';
import dotenv from 'dotenv';
import { assertTestDatabaseUrl } from './helpers/db';

const [, , scope, ...patterns] = process.argv;

if (!scope || patterns.length === 0) {
  console.error('Usage: tsx tests/runScope.ts <auth|events|bookings> <testPathPattern...>');
  process.exit(1);
}

const backendRoot = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(backendRoot, '.env.test'), override: false });

const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  console.error('DATABASE_URL is not configured. Create backend/.env.test from .env.test.example.');
  process.exit(1);
}

try {
  assertTestDatabaseUrl(baseUrl);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const scopedUrl = new URL(baseUrl);
scopedUrl.pathname = `/etb_test_${scope}`;

const jestBin = path.join(backendRoot, 'node_modules', 'jest', 'bin', 'jest.js');
const result = spawnSync(process.execPath, [jestBin, '--runInBand', ...patterns], {
  cwd: backendRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: scopedUrl.toString(),
  },
});

process.exit(result.status ?? 1);
