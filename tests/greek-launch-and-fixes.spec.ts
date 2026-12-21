import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

const root = '/webapps';
async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('the Greek locale has its own sitemap, linked from the root sitemap', async ({ request }) => {
  const index = await request.get(root + '/sitemap.xml');
  expect(index.status()).toBe(200);
  expect(await index.text()).toContain(root + '/sitemaps/el.xml');
  const sitemap = await request.get(root + '/sitemaps/el.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain(root + '/el/image-compressor');
});

test('image compressor explains the 24 megapixel limit in English and Greek', async ({ page }) => {
  const large = await sharp({
    create: { width: 5001, height: 5000, channels: 3, background: '#006093' },
  })
    .png()
    .toBuffer();
  for (const [path, text] of [
    ['/image-compressor', '24 megapixels'],
    ['/el/image-compressor', '24 megapixel'],
  ] as const) {
    await open(page, path);
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: large });
    await expect(page.getByRole('alert')).toContainText(text);
    await expect(page.locator('.preview img')).toHaveCount(0);
  }
});

test('focus timer flags only the minutes field that is out of range', async ({ page }) => {
  await open(page, '/focus-timer');
  const focus = page.getByLabel('Focus (min)', { exact: true });
  const rest = page.getByLabel('Break (min)', { exact: true });
  await focus.fill('0');
  await expect(focus).toHaveAttribute('aria-invalid', 'true');
  await expect(focus).toHaveAttribute('aria-describedby', 'session-error');
  await expect(rest).toHaveAttribute('aria-invalid', 'false');
  await expect(page.locator('#session-error')).toContainText('1 to 180');
  await focus.fill('25');
  await expect(focus).toHaveAttribute('aria-invalid', 'false');
  await expect(focus).not.toHaveAttribute('aria-describedby');
  await expect(page.locator('#session-error')).toHaveCount(0);
});

test('css box shadow returns to the defaults when going back from a settings link', async ({ page }) => {
  await open(page, '/css-box-shadow');
  await page.evaluate(() => {
    location.hash = '0,40,4,0,50,ff0000,0';
  });
  await expect(page.locator('.output')).toHaveText('box-shadow: 0px 40px 4px 0px rgb(255 0 0 / 50%);');
  await page.goBack();
  await expect(page.locator('.output')).toHaveText(
    'box-shadow: 0px 12px 28px -6px rgb(16 42 67 / 24%);',
  );
});
