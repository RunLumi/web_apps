import { test, expect, type Page } from '@playwright/test';

const root = '/webapps';
const batchSlugs = [
  'word-counter',
  'percentage-calculator',
  'text-case-converter',
  'unix-timestamp-converter',
  'qr-code-generator-svg-png',
];

async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

const launches = [
  { id: 'ko', code: 'ko', titleScript: /[\uAC00-\uD7AF]/ },
  { id: 'zh-hans', code: 'zh-Hans', titleScript: /[\u4E00-\u9FFF]/ },
] as const;

for (const { id, code, titleScript } of launches) {
  test(`${code} has its own sitemap, linked from the root sitemap`, async ({ request }) => {
    const index = await request.get(root + '/sitemap.xml');
    expect(index.status()).toBe(200);
    expect(await index.text()).toContain(root + '/sitemaps/' + id + '.xml');

    const sitemap = await request.get(root + '/sitemaps/' + id + '.xml');
    expect(sitemap.status()).toBe(200);
    const body = await sitemap.text();
    for (const slug of batchSlugs) {
      expect(body).toContain(root + '/' + id + '/' + slug);
    }
  });

  test(`word counter renders ${code} copy with its language and alternate links`, async ({ page }) => {
    await open(page, '/' + id + '/word-counter');
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page).toHaveTitle(titleScript);
    await expect(page.locator('link[rel="alternate"][hreflang="' + code + '"]')).toHaveAttribute(
      'href',
      new RegExp('/webapps/' + id + '/word-counter$'),
    );
  });
}
