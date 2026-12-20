import { defineConfig, devices } from '@playwright/test'

const live = process.env.WORT_LIVE === '1'
const baseURL = live ? 'https://goswoj.github.io/wortschatz/' : 'http://127.0.0.1:4173/wortschatz/'
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  workers: 2,
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
    { name: 'android', use: { ...devices['Pixel 5'] } },
  ],
  webServer: live
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /wortschatz/',
        url: baseURL,
      },
})
