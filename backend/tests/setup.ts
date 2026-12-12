import path from 'path';
import dotenv from 'dotenv';
import { assertTestDatabaseUrl } from './helpers/db';

process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(__dirname, '../.env.test'), override: false });

assertTestDatabaseUrl(process.env.DATABASE_URL);
