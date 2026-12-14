// Playwright config for the desktop E2E (desktop/e2e/run.mjs starts it with the Hermes checkout's own runner).
// No imports on purpose: this file is loaded by the runner of another package.
export default {
  testDir: '.',
  testMatch: /.*\.e2e\.ts$/,
  // One real app, a real backend, several launches: minutes, not seconds.
  timeout: 15 * 60_000,
  expect: { timeout: 30_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  outputDir: './out/test-results',
  use: { trace: 'off', screenshot: 'off' },
}
