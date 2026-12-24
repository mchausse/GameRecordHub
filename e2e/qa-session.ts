import { BrowserContext, expect, test as base } from '@playwright/test';

import { declinedCookies } from './consent';

const qaEmail = process.env['QA_E2E_EMAIL'];
const qaPassword = process.env['QA_E2E_PASSWORD'];

type Session = Awaited<ReturnType<BrowserContext['storageState']>>;

/**
 * Adds `signIn`, which signs the test's page in to QA. Each worker submits the form once and shares the
 * session with its tests, because Firebase limits how many passwords a project can verify.
 */
export const test = base.extend<{ signIn: () => Promise<void> }, { qaSession: () => Promise<Session> }>({
  qaSession: [async ({ browser }, use, workerInfo) => {
    let session: Promise<Session> | undefined;
    const create = async () => {
      const baseURL = workerInfo.project.use.baseURL!;
      const context = await browser.newContext({ baseURL, storageState: declinedCookies(baseURL) });
      try {
        const page = await context.newPage();
        await page.goto('/login');
        // Only the QA build has this form, so signed-in tests can never write to production.
        await expect(page.getByText('QA sign-in', { exact: true })).toBeVisible();
        await page.getByLabel('Email', { exact: true }).fill(qaEmail!);
        await page.getByLabel('Password', { exact: true }).fill(qaPassword!);
        await page.getByRole('button', { name: 'Sign in to QA' }).click();
        await expect(page).toHaveURL(/\/games$/);
        // Firebase keeps the signed-in user in IndexedDB.
        return await context.storageState({ indexedDB: true });
      } finally {
        await context.close();
      }
    };
    await use(() => session ??= create());
  }, { scope: 'worker' }],

  signIn: async ({ context, qaSession }, use) => {
    await use(async () => {
      test.skip(!qaEmail || !qaPassword, 'Set QA_E2E_EMAIL and QA_E2E_PASSWORD to test persistence.');
      await context.setStorageState(await qaSession());
    });
  },
});
