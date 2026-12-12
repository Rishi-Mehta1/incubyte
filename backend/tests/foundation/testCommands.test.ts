import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import jestConfig from '../../jest.config';
import globalSetup from '../globalSetup';

interface PackageJsonShape {
  scripts?: Record<string, string>;
}

const backendRoot = path.resolve(__dirname, '../..');

function readPackageScripts(): Record<string, string> {
  const raw = fs.readFileSync(path.join(backendRoot, 'package.json'), 'utf-8');
  const pkg = JSON.parse(raw) as PackageJsonShape;
  return pkg.scripts ?? {};
}

describe('I2: Test commands, coverage configuration, and non-test DB guard', () => {
  it('defines root npm test to run test:auth, test:events, and test:bookings sequentially', () => {
    const scripts = readPackageScripts();
    const rootTest = scripts.test ?? '';

    expect(rootTest).toMatch(/test:auth.*&&.*test:events.*&&.*test:bookings/);
    expect(scripts['test:auth']).toContain('runScope.ts');
    expect(scripts['test:events']).toContain('runScope.ts');
    expect(scripts['test:bookings']).toContain('runScope.ts');
  });

  it('defines test:coverage running Jest sequentially with coverage enabled', () => {
    const scripts = readPackageScripts();
    const coverageScript = scripts['test:coverage'] ?? '';

    expect(coverageScript).toContain('jest');
    expect(coverageScript).toContain('--runInBand');
    expect(coverageScript).toContain('--coverage');
  });

  it('configures Jest collectCoverageFrom to cover all backend source files', () => {
    expect(jestConfig.collectCoverageFrom).toEqual(
      expect.arrayContaining(['src/**/*.ts', '!src/**/*.d.ts']),
    );
  });

  it('refuses to run globalSetup against any database whose name lacks "test"', async () => {
    const originalUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5433/event_booking';

    try {
      await expect(globalSetup()).rejects.toThrow(/test/i);
    } finally {
      if (originalUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalUrl;
      }
    }
  });

  it('refuses to run runScope.ts when DATABASE_URL lacks "test"', () => {
    const tsxBin = path.join(
      backendRoot,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'tsx.cmd' : 'tsx',
    );
    const result = spawnSync(tsxBin, ['tests/runScope.ts', 'auth', 'tests/health.test.ts'], {
      cwd: backendRoot,
      encoding: 'utf-8',
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/event_booking',
      },
    });

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toMatch(/test/i);
  });
});
