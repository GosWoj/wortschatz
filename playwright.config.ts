import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173/wortschatz/'
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  workers: 2,
  timeout: process.env.CI ? 60_000 : 30_000,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /wortschatz/',
    url: baseURL,
  },
})
