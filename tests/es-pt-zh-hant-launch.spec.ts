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
  { id: 'es-es', code: 'es-ES' },
  { id: 'pt-br', code: 'pt-BR' },
  { id: 'pt-pt', code: 'pt-PT' },
  { id: 'zh-hant', code: 'zh-Hant' },
] as const;

test('English llms.txt sits at the root and links the English sitemap', async ({ request }) => {
  const response = await request.get(root + '/llms.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text.startsWith('# Lumi Web Apps\n\n> ')).toBe(true);
  expect(text).toContain('(https://runlumi.app/webapps/sitemaps/en.xml)');
  expect(text).toContain('(https://runlumi.app/webapps/es-419/llms.txt)');
});

for (const { id, code } of launches) {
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

  test(`${code} has its own llms.txt that lists its tools and links its sitemap`, async ({
    request,
  }) => {
    const response = await request.get(root + '/' + id + '/llms.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    const text = await response.text();
    expect(text.startsWith('# Lumi Web Apps\n\n> ')).toBe(true);
    expect(text).toContain('(https://runlumi.app/webapps/sitemaps/' + id + '.xml)');
    for (const slug of batchSlugs) {
      expect(text).toContain('(https://runlumi.app/webapps/' + id + '/' + slug + ')');
    }
    expect(text).not.toContain('(https://runlumi.app/webapps/' + id + '/llms.txt)');
  });

  test(`${code} pages link to the locale llms.txt from the footer`, async ({ page }) => {
    await open(page, '/' + id + '/word-counter');
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('a[href="' + root + '/' + id + '/llms.txt"]').first()).toBeAttached();
  });
}
