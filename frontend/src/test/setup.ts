import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { resetServerWakeState } from '../api/serverWakeState';
import { resetMockDb } from '../mocks/data';
import { server } from '../mocks/server';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockDb();
  resetServerWakeState();
  localStorage.clear();
});

afterAll(() => {
  server.close();
});
