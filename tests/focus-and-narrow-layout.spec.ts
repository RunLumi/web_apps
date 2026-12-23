import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

const root = '/webapps';
async function open(page: Page, path: string) {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('image compressor keeps keyboard focus on the file control after Clear', async ({ page }) => {
  await open(page, '/image-compressor');
  const png = await sharp({ create: { width: 200, height: 100, channels: 4, background: '#006093' } })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'focus.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.preview img')).toBeVisible();
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('.preview img')).toHaveCount(0);
  await expect(page.locator('input[type=file]')).toBeFocused();
});

test('pour-over announces the step label with its pour target', async ({ page }) => {
  await page.clock.install();
  await open(page, '/pour-over-coffee');
  await page.getByLabel('Ground coffee').fill('15');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Bloom the grounds')).toHaveAttribute('aria-live', 'polite');
  await page.clock.fastForward(46000);
  await expect(page.getByText('Pour 2 / 4')).toHaveAttribute('aria-live', 'polite');
});

// Malay copy is longer than English in places, so the Malay pages are measured too.
const narrowSlugs = [
  'image-compressor',
  'json-to-csv',
  'focus-timer',
  'pour-over-coffee',
  'subtitle-shifter',
];
for (const width of [320, 375]) {
  for (const prefix of ['', 'ms/']) {
    for (const slug of narrowSlugs) {
      test(`${prefix || 'en/'}${slug} has no sideways scrolling at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, `/${prefix}${slug}`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
}
