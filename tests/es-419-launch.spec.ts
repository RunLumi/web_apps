import { test, expect, type Page } from '@playwright/test';

const root = '/webapps';
async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('the Spanish (Latin America) locale has its own sitemap, linked from the root sitemap', async ({
  request,
}) => {
  const index = await request.get(root + '/sitemap.xml');
  expect(index.status()).toBe(200);
  expect(await index.text()).toContain(root + '/sitemaps/es-419.xml');
  const sitemap = await request.get(root + '/sitemaps/es-419.xml');
  expect(sitemap.status()).toBe(200);
  const body = await sitemap.text();
  for (const slug of [
    'image-compressor',
    'focus-timer',
    'markdown-to-html',
    'fraction-calculator',
    'decision-matrix',
  ]) {
    expect(body).toContain(root + '/es-419/' + slug);
  }
});

test('decision matrix renders Spanish copy with its own language and alternate links', async ({
  page,
}) => {
  await open(page, '/es-419/decision-matrix');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-419');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page).toHaveTitle(/Matriz de decisión ponderada/);
  await expect(page.locator('link[rel="alternate"][hreflang="es-419"]')).toHaveAttribute(
    'href',
    /\/webapps\/es-419\/decision-matrix$/,
  );
  await expect(page.locator('input[value="Estación Pro"]')).toBeVisible();
});
