import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  testMatch: '**/*.spec.ts',
  timeout: 45000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: '**/public.spec.ts', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: '**/public.spec.ts', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'node playground/server.mjs',
    cwd: '..',
    url: 'http://127.0.0.1:4174/api/health',
    env: { PORT: '4174', HOST: '127.0.0.1', PLAYGROUND_ACCESS: 'private', PLAYGROUND_TOKEN: '', OPENAI_API_KEY: '', OPENAI_MODEL: '' },
    reuseExistingServer: false,
  },
});
