import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

const root = '/webapps';
const batchSlugs = [
  'image-compressor',
  'json-to-csv',
  'focus-timer',
  'pour-over-coffee',
  'subtitle-shifter',
];

async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('Ukrainian has its own sitemap, linked from the root sitemap', async ({ request }) => {
  const index = await request.get(root + '/sitemap.xml');
  expect(index.status()).toBe(200);
  expect(await index.text()).toContain(root + '/sitemaps/uk.xml');

  const sitemap = await request.get(root + '/sitemaps/uk.xml');
  expect(sitemap.status()).toBe(200);
  const body = await sitemap.text();
  for (const slug of batchSlugs) {
    expect(body).toContain(root + '/uk/' + slug);
  }
});

test('Ukrainian has its own llms.txt that lists its tools and links its sitemap', async ({
  request,
}) => {
  const response = await request.get(root + '/uk/llms.txt');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text.startsWith('# Lumi Web Apps\n\n> ')).toBe(true);
  expect(text).toContain('(https://runlumi.app/webapps/sitemaps/uk.xml)');
  expect(text).toContain('(https://runlumi.app/webapps/ro/llms.txt)');
  for (const slug of batchSlugs) {
    expect(text).toContain('(https://runlumi.app/webapps/uk/' + slug + ')');
  }
  expect(text).not.toContain('(https://runlumi.app/webapps/uk/llms.txt)');
});

test('Ukrainian pages are marked uk and link the locale llms.txt from the footer', async ({ page }) => {
  await open(page, '/uk/image-compressor');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.locator('a[href="' + root + '/uk/llms.txt"]').first()).toBeAttached();
});

test('image compressor explains the 24 megapixel limit in Ukrainian', async ({ page }) => {
  const large = await sharp({
    create: { width: 5001, height: 5000, channels: 3, background: '#006093' },
  })
    .png()
    .toBuffer();
  await open(page, '/uk/image-compressor');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: large });
  await expect(page.getByRole('alert')).toContainText('24 мегапікселі');
  await expect(page.locator('.preview img')).toHaveCount(0);
});

test('focus timer flags only the minutes field that is out of range in Ukrainian', async ({ page }) => {
  await open(page, '/uk/focus-timer');
  const focus = page.getByLabel('Концентрація (хв)', { exact: true });
  const rest = page.getByLabel('Перерва (хв)', { exact: true });
  await focus.fill('0');
  await expect(focus).toHaveAttribute('aria-invalid', 'true');
  await expect(rest).toHaveAttribute('aria-invalid', 'false');
  await expect(page.locator('#session-error')).toContainText('від 1 до 180');
  await focus.fill('25');
  await expect(page.locator('#session-error')).toHaveCount(0);
});

test('subtitle shifter prints the drift speed with a Ukrainian decimal comma', async ({ page }) => {
  await open(page, '/uk/subtitle-shifter');
  await page.getByRole('button', { name: 'Дрейф у двох точках', exact: true }).click();
  // The default sync points give 3,000 ms of target span over 2,750 ms of source span.
  await expect(page.locator('.meta').filter({ hasText: 'Швидкість' })).toContainText(
    'Швидкість: 1,0909×',
  );
});

test('json to csv writes Ukrainian semicolon exports with decimal commas', async ({ page }) => {
  await open(page, '/uk/json-to-csv');
  await page.getByLabel('JSON', { exact: true }).fill('[{"price": 3.5, "qty": 2}]');
  await expect(page.locator('pre').filter({ hasText: '"3,5";"2"' })).toHaveCount(1);
});

test('json to csv puts each count before its label, so one row reads correctly', async ({ page }) => {
  await open(page, '/json-to-csv');
  await page.getByLabel('JSON', { exact: true }).fill('[{"price": 3.5, "qty": 2}]');
  await expect(page.locator('.meta').filter({ hasText: 'Rows' })).toContainText(
    'Rows: 1 · Columns: 2 · First 5 rows',
  );

  await open(page, '/uk/json-to-csv');
  await page.getByLabel('JSON', { exact: true }).fill('[{"a": 1}, {"a": 2}, {"a": 3}]');
  await expect(page.locator('.meta').filter({ hasText: 'Рядки' })).toContainText(
    'Рядки: 3 · Стовпці: 1 · Перші 5 рядків',
  );
});
