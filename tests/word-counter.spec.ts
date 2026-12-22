import { test, expect, type Page } from '@playwright/test';

const root = '/webapps';
async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('platform limit bars keep valid ARIA values and describe the overage in text', async ({ page }) => {
  await open(page, '/word-counter');
  const input = page.getByRole('textbox', { name: 'Your text' });
  const xBar = page.getByRole('progressbar', { name: 'X / Twitter' });

  await input.fill('word '.repeat(10));
  await expect(xBar).toHaveAttribute('aria-valuemax', '280');
  await expect(xBar).toHaveAttribute('aria-valuenow', '50');

  // 350 characters against the 280-character X limit: the bar stops at its maximum,
  // and the text value states the real count and the overage.
  await input.fill('word '.repeat(70));
  await expect(xBar).toHaveAttribute('aria-valuemax', '280');
  await expect(xBar).toHaveAttribute('aria-valuenow', '280');
  await expect(xBar).toHaveAttribute('aria-valuetext', /350 \/ 280.*70 over limit/);
});
