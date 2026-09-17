import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 45000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node playground/server.mjs',
    cwd: '..',
    url: 'http://127.0.0.1:4174/api/health',
    env: { PORT: '4174', HOST: '127.0.0.1', PLAYGROUND_TOKEN: '', OPENAI_API_KEY: '', OPENAI_MODEL: '' },
    reuseExistingServer: false,
  },
});
