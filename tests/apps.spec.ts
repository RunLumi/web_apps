import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = '/webapps';
async function open(page: Page, path = '') {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}
async function download(page: Page, name: RegExp) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name }).click();
  return readFile(await (await pending).path());
}
test('Cloudflare serves only scoped assets with redirects, security headers and real 404s', async ({
  request,
}) => {
  const entry = await request.get(root);
  expect(entry.status()).toBe(200);
  expect(entry.headers()['referrer-policy']).toBe('no-referrer');
  const csp = entry.headers()['content-security-policy'];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain('https://www.googletagmanager.com');
  expect(csp).toContain('https://*.google-analytics.com');
  expect(csp).toContain('https://analytics.google.com');
  expect(csp).toContain('https://*.analytics.google.com');
  expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  expect((await request.get(root + '/running-pace/')).url()).toMatch(/\/webapps\/running-pace$/);
  expect((await request.get(root + '/sitemap.xml')).headers()['content-type']).toContain('xml');
  expect((await request.get(root + '/sitemaps/en.xml')).status()).toBe(200);
  expect((await request.get(root + '/sitemaps/vi.xml')).status()).toBe(200);
  expect((await request.get(root + '/og/running-pace.png')).status()).toBe(200);
  const missing = await request.get(root + '/missing');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('noindex');
  expect((await request.get('/')).status()).toBe(404);
});
test('keyboard search, saved apps, layout and navigation work across reloads', async ({ page }) => {
  await open(page);
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.getByRole('searchbox').fill('json-to-csv');
  const jsonCsvCard = page.locator('.card').filter({ has: page.locator('a[href$="/json-to-csv"]') });
  await expect(jsonCsvCard).toHaveCount(1);
  await jsonCsvCard.locator('button').click();
  await page.locator('header').getByRole('link', { name: 'Saved apps' }).click();
  await expect(page.locator('.result-head')).toContainText('Saved apps (1)');
  await page.getByRole('button', { name: 'List view' }).click();
  await page.reload();
  await expect(page.locator('.cards.list .card')).toHaveCount(1);
  await page.locator('.card a').click();
  await expect(page.locator('.bookmark')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bookmark').click();
  await page.locator('header').getByRole('link', { name: 'Saved apps' }).click();
  await expect(page.locator('.empty')).toContainText('No saved apps yet');
  // With four locales the header shows a language dialog instead of inline links.
  await page.locator('header [data-lang-picker]').click();
  await page.locator('#languages').getByRole('link', { name: 'Tiếng Việt' }).click();
  await page.getByRole('searchbox').fill('ca phe');
  await expect(
    page
      .locator('.card')
      .filter({ has: page.locator('a[href$="/pour-over-coffee"]') })
      .locator('h2'),
  ).toHaveText('Pha cà phê lọc');
  await page.locator('header [data-privacy]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('footer exposes categories, SEO language switcher, sitemaps and latest build time', async ({
  page,
}) => {
  await open(page, '/json-to-csv');
  const footer = page.locator('footer.site-footer');
  await expect(footer.getByRole('link', { name: 'Developer & data' })).toHaveAttribute(
    'href',
    '/webapps/category/developer',
  );
  await expect(footer.getByRole('link', { name: 'Sitemap', exact: true })).toHaveAttribute(
    'href',
    '/webapps/sitemap.xml',
  );
  const buildTime = footer.locator('time[datetime]');
  await expect(buildTime).toBeVisible();
  const iso = await buildTime.getAttribute('datetime');
  expect(iso && !Number.isNaN(Date.parse(iso))).toBe(true);
  const viSwitch = footer.locator('.foot-lang-list a[hreflang="vi"]');
  // Above 12 live locales the footer keeps non-Tier-1 locales in a collapsed "More languages" list.
  if (!(await viSwitch.isVisible())) await footer.locator('.foot-more-langs > summary').click();
  await expect(viSwitch).toHaveAttribute('href', '/webapps/vi/json-to-csv');
  await viSwitch.click();
  await expect(page).toHaveURL(/\/webapps\/vi\/json-to-csv$/);
  await expect(page.locator('footer.site-footer .foot-lang-list a[hreflang="vi"]')).toHaveAttribute(
    'aria-current',
    'page',
  );
});
test('keyboard search in Vietnamese works at 320px with forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page, '/vi');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('/');
  await page.keyboard.type('phu de');
  await expect(page.locator('.card h2').first()).toHaveText('Chỉnh giờ phụ đề');
  await page.locator('.mobile-categories summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.mobile-categories nav')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mobile-categories summary')).toBeFocused();
  await expect(page.locator('.mobile-categories nav')).toBeHidden();
});
test('mobile categories and cross-category search lazy-load the matching catalog', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page);
  await page.locator('.mobile-categories summary').click();
  await page.locator('.mobile-categories').getByRole('link', { name: 'Images & graphics', exact: true }).click();
  await expect(page).toHaveURL(/\/category\/images$/);
  await page.getByRole('searchbox').fill('pour-over coffee');
  await expect(page.locator('.card h2').first()).toHaveText('Pour-over coffee');
});
test('image compression produces a real resized JPEG with no uploads', async ({ page }) => {
  await open(page, '/image-compressor');
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url());
  });
  const input = await sharp({ create: { width: 200, height: 100, channels: 4, background: '#006093' } })
    .png()
    .toBuffer();
  await page.getByLabel('Longest side').fill('80');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'private.png', mimeType: 'image/png', buffer: input });
  await expect(page.locator('.preview img')).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download image' }).click();
  const jpeg = await sharp(await (await pending).path()).metadata();
  expect([jpeg.width, jpeg.height, jpeg.format]).toEqual([80, 40, 'jpeg']);
  expect(requests.filter((u) => !u.includes('/_astro/'))).toEqual([]);
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('invalid') });
  await expect(page.getByRole('alert')).toHaveText('Choose a JPEG, PNG or WebP up to 20 MB.');
  await expect(page.locator('.preview img')).toHaveCount(0);
});
test('image compressor refuses a photo over 24 megapixels from its header', async ({ page }) => {
  await open(page, '/image-compressor');
  // 5000 × 5000 is 25 megapixels. A flat PNG is tiny, so only the declared size can trigger the refusal.
  const huge = await sharp({ create: { width: 5000, height: 5000, channels: 3, background: '#ffffff' } })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: huge });
  await expect(page.getByRole('alert')).toHaveText(
    'This photo has more than 24 megapixels. Choose a smaller photo.',
  );
  await expect(page.locator('.preview img')).toHaveCount(0);
});
test('JSON worker validates, converts and exports local data', async ({ page }) => {
  await open(page, '/json-to-csv');
  await page.getByLabel('JSON', { exact: true }).fill('[{"name":"Lan","parent":{"id":123}}]');
  await expect(page.locator('pre')).toContainText('parent.id');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('"Lan","123"');
  await page.locator('textarea').fill('not JSON');
  await expect(page.getByRole('alert')).toContainText('Invalid JSON');
  await expect(page.getByRole('button', { name: 'Download .csv' })).toBeDisabled();
});
test('JSON worker auto-detects and converts JSON Lines (NDJSON)', async ({ page }) => {
  await open(page, '/json-to-csv');
  await page.getByLabel('JSON', { exact: true }).fill('{"city":"Huế","qty":2}\n{"city":"Đà Nẵng","qty":5}');
  await expect(page.locator('.meta')).toContainText('JSON Lines (NDJSON)');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('"Huế","2"');
  expect(file.toString()).toContain('"Đà Nẵng","5"');
  await page.getByLabel('Input format').selectOption('json');
  await expect(page.getByRole('alert')).toContainText('Invalid JSON');
  await page.getByLabel('Input format').selectOption('jsonl');
  await expect(page.locator('.meta')).toContainText('Rows: 2');
});
test('subtitle export and clipped cue feedback', async ({ page }) => {
  await open(page, '/subtitle-shifter');
  await expect(page.locator('pre')).toContainText('00:00:02,500');
  await page.getByLabel('Offset').fill('-5500');
  await expect(page.locator('.meta')).toContainText('Removed: 1');
  await expect(page.getByRole('button', { name: /Download .srt/ })).toBeDisabled();
  await page.getByRole('checkbox').check();
  const file = await download(page, /Download .srt/);
  expect(file.toString()).toContain('00:00:00,500 --> 00:00:03,000');
});
test('subtitle offset flags a fractional value to assistive technology', async ({ page }) => {
  await open(page, '/subtitle-shifter');
  const offset = page.getByLabel('Offset');
  await offset.fill('1.5');
  await expect(offset).toHaveAttribute('aria-invalid', 'true');
  await expect(offset).toHaveAccessibleDescription(
    'Enter a whole number of milliseconds within ±24 hours.',
  );
  await offset.fill('-750');
  await expect(offset).toHaveAttribute('aria-invalid', 'false');
});
test('subtitle two-point drift aligns timestamps and validates anchor order', async ({ page }) => {
  await open(page, '/subtitle-shifter');
  await page.getByRole('button', { name: 'Two-point drift' }).click();
  await expect(page.locator('.meta')).toContainText('Speed: 1.0909×');
  await expect(page.locator('pre')).toContainText('00:00:02,500 --> 00:00:04,409');
  await expect(page.locator('pre')).toContainText('00:00:05,500 --> 00:00:08,227');
  const file = await download(page, /Download .srt/);
  expect(file.toString()).toContain('00:00:02,500 --> 00:00:04,409');
  await page.getByLabel('Cue 2 subtitle time').fill('00:00:01,000');
  await expect(page.getByRole('alert')).toContainText(
    'The second sync point must come after the first for both subtitle and video times.',
  );
  await expect(page.getByRole('button', { name: 'Download .srt' })).toBeDisabled();
});
test('CSS settings links round-trip and reject untrusted values', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, '/css-box-shadow');
  await page.getByLabel('Inset').check();
  await page.getByRole('button', { name: 'Copy settings link' }).click();
  await expect(page.getByText('Copied', { exact: true })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/#0,12,28,-6,24,102a43,1$/);
  await page.goto(root);
  await page.goto(link);
  await expect(page.locator('code')).toContainText('inset');
  await page.goto(root + '/css-box-shadow#malformed');
  await expect(page.getByRole('alert')).toBeVisible();
});
test('CSS box shadow supports adding, reordering, sharing, and stylesheet-valid multi-layer output', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, '/css-box-shadow');
  await page.getByRole('button', { name: 'Add layer' }).click();
  await page.getByLabel('Inset').check();
  const before = await page.locator('code.output').innerText();
  expect(before).toBe(
    'box-shadow: 0px 12px 28px -6px rgb(16 42 67 / 24%), inset 0px 16px 28px -6px rgb(16 42 67 / 24%);',
  );
  // Move layer 2 above layer 1 and verify CSS declaration order reverses and parses cleanly in a real stylesheet.
  await page.getByRole('button', { name: 'Move up: Layer 2' }).click();
  const after = await page.locator('code.output').innerText();
  expect(after).toBe(
    'box-shadow: inset 0px 16px 28px -6px rgb(16 42 67 / 24%), 0px 12px 28px -6px rgb(16 42 67 / 24%);',
  );
  const applied = await page.evaluate((rule) => {
    const style = document.createElement('style');
    style.textContent = `#__shadow_probe { ${rule} }`;
    document.head.append(style);
    const probe = document.createElement('div');
    probe.id = '__shadow_probe';
    document.body.append(probe);
    const computed = getComputedStyle(probe).boxShadow;
    probe.remove();
    style.remove();
    return computed;
  }, after);
  expect(applied).toContain('inset');
  expect(applied).toContain('16px');
  expect(applied).toContain('12px');
  // Share link round-trips both layers in order across navigation.
  await page.getByRole('button', { name: 'Copy settings link' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/#0,16,28,-6,24,102a43,1;0,12,28,-6,24,102a43,0$/);
  await page.goto(root);
  await page.goto(link);
  await expect(page.locator('code.output')).toHaveText(after);
  // Removing the selected layer leaves the remaining layer and preserves single-layer export format.
  await page.getByRole('button', { name: 'Remove layer: Layer 1' }).click();
  await expect(page.locator('code.output')).toHaveText(
    'box-shadow: 0px 12px 28px -6px rgb(16 42 67 / 24%);',
  );
  // Invalid multi-layer link (too many layers) falls back with alert.
  const seven = Array(7).fill('0,12,28,-6,24,102a43,0').join(';');
  await page.goto(root + '/css-box-shadow#' + seven);
  await expect(page.getByRole('alert')).toBeVisible();
});
test('focus timer uses elapsed time and supports pause and break', async ({ page }) => {
  await page.clock.install();
  await open(page, '/focus-timer');
  await page.getByLabel('Focus (min)').fill('1');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(3000);
  await expect(page.getByRole('timer')).toHaveText(/00:5[67]/);
  await page.getByRole('button', { name: 'Pause' }).click();
  const paused = await page.getByRole('timer').innerText();
  await page.clock.fastForward(20000);
  expect(await page.getByRole('timer').innerText()).toBe(paused);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(61000);
  await expect(page.getByRole('timer')).toHaveText('00:00');
  await page.getByRole('button', { name: 'Switch to break' }).click();
  await expect(page.getByRole('timer')).toHaveText('05:00');
});
test('focus timer full-screen mode fills the viewport, enlarges the dial, and exits on Escape', async ({
  page,
}) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, '/focus-timer');
  const toggle = page.getByRole('button', { name: 'Full screen' });
  await toggle.click();
  const panel = page.locator('.timer');
  await expect(panel).toHaveClass(/\bfullscreen\b/);
  const box = await panel.boundingBox();
  expect(box && box.width >= 1279 && box.height >= 899).toBe(true);
  const statSize = await page
    .locator('.dial .stat')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(statSize).toBeGreaterThan(80);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(2000);
  await expect(page.getByRole('timer')).toHaveText(/24:5[78]/);
  // Exit via Escape and verify focus returns to the toggle button.
  await page.keyboard.press('Escape');
  await expect(panel).not.toHaveClass(/\bfullscreen\b/);
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeFocused();
  // Ensure narrow mobile viewport never overflows horizontally in full-screen mode.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(panel).toHaveClass(/\bfullscreen\b/);
  const overflow = await panel.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(overflow).toBe(false);
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(panel).not.toHaveClass(/\bfullscreen\b/);
});
test('coffee scale targets and timed pours update together', async ({ page }) => {
  await page.clock.install();
  await open(page, '/pour-over-coffee');
  await page.getByLabel('Ground coffee').fill('15');
  await expect(page.getByText('Pour to 45 g')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.fastForward(46000);
  await expect(page.getByText('Pour to 120 g')).toBeVisible();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('timer')).toHaveText('00:00');
});
test('coffee recipe share link restores dose, ratio and timings and rejects malformed links', async ({
  page,
  context,
}) => {
  await page.clock.install();
  await open(page, '/pour-over-coffee#15,16.5,0,30,60,90');
  await expect(page.getByLabel('Ground coffee')).toHaveValue('15');
  await expect(page.locator('h2', { hasText: '1∶16.5' })).toBeVisible();
  await expect(page.locator('tbody tr').nth(1).locator('td').first()).toHaveText('00:30');
  await expect(page.locator('tbody tr').nth(3).locator('td').first()).toHaveText('01:30');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.fastForward(31000);
  await expect(page.locator('tbody tr').nth(1)).toHaveAttribute('aria-current', 'step');
  await page.clock.fastForward(105000);
  await expect(page.getByText('Recipe complete')).toBeVisible();

  const second = await context.newPage();
  await open(second, '/pour-over-coffee#999,16,0,45,90,135&secret=1');
  await expect(second.getByRole('alert')).toHaveText('Invalid settings link. Showing defaults.');
  await expect(second.getByLabel('Ground coffee')).toHaveValue('20');
  await second.close();
});
test('teams are downloadable without roster storage', async ({ page }) => {
  await open(page, '/team-generator');
  await page.locator('textarea').fill('Lan\nHoa\nAva\nSam\nYin');
  await page.getByRole('button', { name: 'Generate teams' }).click();
  // The language picker also renders h3 tier headings before the results, so match the team heading by its text.
  await expect(page.getByRole('heading', { name: 'Team 1 (3)' })).toBeVisible();
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('Yin');
  await page.reload();
  await expect(page.locator('textarea')).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Yin');
});
test('team generator rotates partners across classroom rounds and resets on edit', async ({ page }) => {
  await open(page, '/team-generator');
  const roster = Array.from({ length: 8 }, (_, i) => `Student ${i + 1}`).join('\n');
  await page.locator('textarea').fill(roster);
  await page.getByLabel('Number of teams').fill('4');
  await page.getByRole('button', { name: 'Generate teams' }).click();
  await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rotate partners' }).click();
  await expect(page.getByText('Round 2 · Repeat pairs: 0')).toBeVisible();
  await page.getByRole('button', { name: 'Rotate partners' }).click();
  await expect(page.getByText('Round 3 · Repeat pairs: 0')).toBeVisible();
  await page.getByRole('button', { name: 'Shuffle again' }).click();
  await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
  await page.getByLabel('Number of teams').fill('3');
  await expect(page.getByRole('button', { name: 'Rotate partners' })).toBeHidden();
  await expect(page.getByText('Round 1', { exact: true })).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Student 1');
});
test('pace planner exports the last fractional mile', async ({ page }) => {
  await open(page, '/running-pace');
  await page.getByLabel('Split every').selectOption('mi');
  await expect(page.locator('tbody tr')).toHaveCount(7);
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toMatch(/,50:00$/);
});
test('pace planner prints a compact wrist split band with controls hidden', async ({ page }) => {
  await open(page, '/running-pace');
  await page.evaluate(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => {
      (window as unknown as { __prints: number }).__prints += 1;
    };
  });
  await page.getByRole('button', { name: 'Print split band' }).click();
  expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
  await page.getByRole('button', { name: '42.195 km' }).click();
  await page.getByLabel('Goal (hh:mm:ss)').fill('03:30:00');
  await expect(page.locator('tbody tr')).toHaveCount(43);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.pace-band-actions')).toBeHidden();
  await expect(page.locator('.pace-band-summary')).toBeVisible();
  await expect(page.locator('.pace-band-summary')).toContainText('42.195 km · 03:30:00 · 04:59 / km');
  const box = await page.locator('.pace-band').boundingBox();
  const tableBox = await page.locator('.pace-band table').boundingBox();
  expect(box && box.width >= 180 && box.width <= 215).toBe(true);
  expect(tableBox && box && tableBox.x + tableBox.width <= box.x + box.width + 1).toBe(true);
  const tableOverflow = await page
    .locator('.pace-band .table-scroll')
    .evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
  expect(tableOverflow).toBe(false);
  // German headers ("Abschnittszeit", "Gesamtzeit") and fractional miles must also stay inside the cut border.
  await page.emulateMedia({ media: 'screen' });
  await page.getByLabel('Split every').selectOption('mi');
  await page.emulateMedia({ media: 'print' });
  const miBandBox = await page.locator('.pace-band').boundingBox();
  const miTableBox = await page.locator('.pace-band table').boundingBox();
  expect(miTableBox && miBandBox && miTableBox.x + miTableBox.width <= miBandBox.x + miBandBox.width + 1).toBe(true);
  await open(page, '/de/running-pace');
  await page.emulateMedia({ media: 'print' });
  const deBandBox = await page.locator('.pace-band').boundingBox();
  const deTableBox = await page.locator('.pace-band table').boundingBox();
  expect(deTableBox && deBandBox && deTableBox.x + deTableBox.width <= deBandBox.x + deBandBox.width + 1).toBe(true);
});
test('diacritics stripper cleans Vietnamese and German text and exports txt', async ({ page }) => {
  await open(page, '/diacritics-stripper');
  await page.getByLabel('Text to clean').fill('Đà Nẵng & Straße');
  await expect(page.locator('pre')).toHaveText('Da Nang & Strasse');
  await page.getByLabel('Output mode').selectOption('slug');
  await expect(page.locator('pre')).toHaveText('da-nang-strasse');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toBe('da-nang-strasse');
});
test('rental property calculator updates cash flow and exports CSV', async ({ page }) => {
  await open(page, '/rental-property-calculator');
  await expect(page.locator('.stat')).toContainText('225.44');
  await page.getByLabel('Gross monthly rent').fill('3000');
  await expect(page.locator('.stat')).toContainText('555.04');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('3000.00');
});
test('markdown to HTML escapes XSS payloads and exports clean HTML', async ({ page }) => {
  await open(page, '/markdown-to-html');
  await page
    .getByLabel('Markdown source')
    .fill('# Title\n\n<script>alert(1)</script> [bad](javascript:alert(1))');
  await page.getByRole('button', { name: 'HTML source' }).click();
  await expect(page.locator('pre')).toContainText('&lt;script&gt;alert(1)&lt;/script&gt;');
  await expect(page.locator('pre')).not.toContainText('javascript:');
  const file = await download(page, /Download .html/);
  expect(file.toString()).toContain('<h1 id="title">Title</h1>');
});
test('cups to grams converts flour and sugar and exports CSV', async ({ page }) => {
  await open(page, '/cups-to-grams-converter');
  await expect(page.locator('.stat')).toContainText('120');
  await page.getByLabel('Amount', { exact: true }).fill('2');
  await expect(page.locator('.stat')).toContainText('240');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('240');
});
test('CSS text-shadow switches presets and updates output rule', async ({ page }) => {
  await open(page, '/css-text-shadow');
  await page.getByRole('button', { name: 'Neon glow', exact: true }).click();
  await expect(page.locator('code.output')).toContainText('text-shadow:');
  await page.getByRole('button', { name: 'Add layer' }).click();
  await expect(page.locator('code.output')).toContainText(',');
});
test('dedupe and sort lines removes duplicates and exports cleaned txt', async ({ page }) => {
  await open(page, '/dedupe-sort-lines');
  await page.getByLabel('Input lines').fill('Banana\napple\nApple\n\nCherry');
  await page.getByLabel('Sort order').selectOption('asc');
  await expect(page.locator('pre')).toHaveText('apple\nBanana\nCherry');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toBe('apple\nBanana\nCherry');
});
test('llms.txt generator formats structure and exports llms.txt', async ({ page }) => {
  await open(page, '/llms-txt-generator');
  await page.getByLabel('Site name', { exact: true }).fill('Acme Docs');
  await expect(page.locator('pre')).toContainText('# Acme Docs');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('# Acme Docs');
});
test('fraction calculator simplifies and computes exact arithmetic', async ({ page }) => {
  await open(page, '/fraction-calculator');
  await expect(page.locator('.stat')).toHaveText('3/4');
  await page.getByRole('button', { name: '3/4 + 5/6', exact: true }).click();
  await expect(page.locator('.stat')).toHaveText('19/12');
});
test('chord transposer shifts chords and exports txt', async ({ page }) => {
  await open(page, '/chord-transposer');
  await page.getByLabel('Chord sheet input', { exact: true }).fill('[G]Hello [D/F#]world');
  await expect(page.locator('pre')).toContainText('[A]Hello [E/G#]world');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('[A]Hello [E/G#]world');
});
test('decision matrix ranks options and exports CSV', async ({ page }) => {
  await open(page, '/decision-matrix');
  await expect(page.locator('.stat')).toContainText('Ultrabook Air');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Ultrabook Air');
});
test('decision matrix announces a changed top choice politely', async ({ page }) => {
  await open(page, '/decision-matrix');
  const topChoice = page.locator('.stat');
  await expect(topChoice).toContainText('Ultrabook Air');
  await expect(topChoice).toHaveAttribute('aria-live', 'polite');
  for (const criterion of ['Price & value', 'Performance', 'Battery life', 'Portability']) {
    await page.getByLabel(`Budget Plus — ${criterion}`, { exact: true }).fill('10');
  }
  await expect(topChoice).toContainText('Budget Plus');
});
test('citation generator switches styles and exports citations.txt', async ({ page }) => {
  await open(page, '/citation-generator');
  await page.getByRole('button', { name: 'BibTeX', exact: true }).click();
  await expect(page.locator('pre')).toContainText('@');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('APA');
});
test('house flip calculator checks 70% rule and exports CSV', async ({ page }) => {
  await open(page, '/house-flip-calculator');
  await expect(page.locator('.stat')).toContainText('66,880.00');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('66880.00');
});
test('scientific notation converter counts sig figs and rounds accurately', async ({ page }) => {
  await open(page, '/scientific-notation-converter');
  await expect(page.locator('.stat')).toContainText('4.50');
  await page.getByRole('button', { name: '299792458', exact: true }).click();
  await page.getByLabel('Round to significant figures', { exact: true }).check();
  await expect(page.locator('.stat')).toContainText('3.00');
});
test('concrete calculator computes slab cubic yards and exports CSV', async ({ page }) => {
  await open(page, '/concrete-calculator');
  await expect(page.locator('.stat')).toContainText('1.358');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('62');
});
test('business days calculator excludes weekends and custom holidays', async ({ page }) => {
  await open(page, '/business-days-calculator');
  await expect(page.locator('.stat')).toHaveText('21');
  await page.getByRole('button', { name: 'Add / subtract business days', exact: true }).click();
  await expect(page.locator('.stat')).toHaveText(/2026-/);
});
test('duotone photo filter processes a local PNG without uploads', async ({ page }) => {
  await open(page, '/duotone-photo-filter');
  const input = await sharp({ create: { width: 40, height: 30, channels: 4, background: '#3399cc' } })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: input });
  await expect(page.locator('.preview img')).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download image', exact: true }).click();
  const out = await sharp(await (await pending).path()).metadata();
  expect([out.width, out.height, out.format]).toEqual([40, 30, 'png']);
});
test('pixel art converter quantizes a local PNG and downloads PNG', async ({ page }) => {
  await open(page, '/pixel-art-converter');
  const input = await sharp({ create: { width: 48, height: 32, channels: 4, background: '#006093' } })
    .png()
    .toBuffer();
  await page.locator('.workbench select').selectOption('gameboy');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'sprite.png', mimeType: 'image/png', buffer: input });
  await expect(page.locator('.preview img')).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PNG', exact: true }).click();
  const out = await sharp(await (await pending).path()).metadata();
  expect([out.width, out.height, out.format]).toEqual([48, 32, 'png']);
});
test('printable calendar generator builds a valid local PDF file', async ({ page }) => {
  await open(page, '/printable-calendar-generator');
  await expect(page.locator('table')).toContainText('31');
  const file = await download(page, /Download .pdf/);
  expect(file.subarray(0, 5).toString()).toBe('%PDF-');
});
test('HTML tag stripper removes scripts, decodes entities, and exports txt', async ({ page }) => {
  await open(page, '/html-tag-stripper');
  await expect(page.locator('pre')).toContainText('Visit Lumi (https://runlumi.app) & enjoy.');
  await expect(page.locator('pre')).not.toContainText('alert(1)');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('Hello');
});
test('marketing funnel calculator computes ROAS and exports CSV', async ({ page }) => {
  await open(page, '/marketing-funnel-calculator');
  await expect(page.locator('.stat')).toContainText('3.84');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('284.00');
});
test('oven temperature converter maps 350F to air fryer and Gas Mark 4', async ({ page }) => {
  await open(page, '/oven-temp-converter');
  await expect(page.locator('.stat')).toContainText('325');
  await expect(page.locator('.stat')).toContainText('24');
  await expect(page.locator('.panel')).toContainText('Gas Mark 4');
});
test('HMAC generator computes SHA-256 vector and verifies match', async ({ page }) => {
  await open(page, '/hmac-generator');
  const expected = 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8';
  await expect(page.locator('code.output')).toHaveText(expected);
  await page.getByLabel('Verify against signature (optional)', { exact: true }).fill(expected);
  await expect(page.getByRole('status')).toContainText('matches');
});
test('ring size converter matches 17.3 mm to US 7 / EU 54 / UK N 1/2', async ({ page }) => {
  await open(page, '/ring-size-converter');
  await expect(page.locator('.stat')).toContainText('US 7');
  await expect(page.locator('.stat')).toContainText('EU 54');
});
test('regex tester highlights ISO dates and extracts capture groups', async ({ page }) => {
  await open(page, '/regex-tester');
  await expect(page.locator('mark')).toHaveCount(2);
  await expect(page.locator('.table-scroll').first().locator('tbody tr')).toHaveCount(2);
});
test('triangle solver solves 3-4-5 right triangle with SVG diagram', async ({ page }) => {
  await open(page, '/triangle-solver');
  await expect(page.locator('.stat')).toHaveText('6');
  await expect(page.locator('.panel svg[role="img"]')).toBeVisible();
  await page.getByRole('button', { name: '5-5-5', exact: true }).click();
  await expect(page.locator('.stat')).toContainText('10.8');
});
test('URL encoder and parser parses duplicate query params', async ({ page }) => {
  await open(page, '/url-encoder-parser');
  await page.getByRole('button', { name: 'Parse & Edit URL', exact: true }).click();
  await expect(page.locator('.panel input[value="chào bạn"]')).toBeVisible();
  await expect(page.locator('.panel code.output')).toContainText('https://runlumi.app/webapps/json-to-csv');
});
test('AC BTU calculator recommends 8,000 BTU for default 300 sq ft room', async ({ page }) => {
  await open(page, '/ac-btu-calculator');
  await expect(page.locator('.stat')).toContainText('8,000');
});
test('dice roller rolls polyhedral expressions and records history', async ({ page }) => {
  await open(page, '/dice-roller');
  await expect(page.locator('.stat')).toBeVisible();
  await page.getByRole('button', { name: 'Roll dice', exact: true }).click();
  await expect(page.locator('.table-scroll tbody tr').first()).toBeVisible();
});
test('POD profit calculator computes net profit and exports CSV', async ({ page }) => {
  await open(page, '/pod-profit-calculator');
  await expect(page.locator('.stat')).toContainText('9.91');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('9.91');
});
test('braille translator converts text to Unicode Braille and exports txt', async ({ page }) => {
  await open(page, '/braille-translator');
  await expect(page.locator('pre')).toHaveText('⠠⠓⠑⠇⠇⠕ ⠼⠃⠚⠃⠋');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toBe('⠠⠓⠑⠇⠇⠕ ⠼⠃⠚⠃⠋');
});
test('punnett square computes monohybrid 3:1 and dihybrid 9:3:3:1 ratios', async ({ page }) => {
  await open(page, '/punnett-square');
  await expect(page.locator('.stat').first()).toHaveText('3:1');
  await expect(page.locator('.stat').nth(1)).toHaveText('1:2:1');
  await page.getByRole('button', { name: 'Dihybrid (4×4)', exact: true }).click();
  await expect(page.locator('.stat').first()).toHaveText('9:3:3:1');
});
test('email button generator renders WCAG contrast, VML HTML, and exports .html', async ({ page }) => {
  await open(page, '/email-button-generator');
  await expect(page.locator('.stat').first()).toContainText('5.17');
  await expect(page.locator('pre.output')).toContainText('v:roundrect');
  const file = await download(page, /Download .html/);
  expect(file.toString()).toContain('Get started');
});
test('podcast chapter formatter switches to JSON and exports formatted chapters', async ({ page }) => {
  await open(page, '/podcast-chapter-formatter');
  await expect(page.locator('pre.output')).toContainText('00:00');
  await page.getByRole('tab', { name: 'JSON', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('"version": "1.2.0"');
  const file = await download(page, /Download .json/);
  expect(file.toString()).toContain('"chapters"');
});
test('NATO phonetic speller encodes LUMI-42 and supports ICAO radio digits', async ({ page }) => {
  await open(page, '/nato-phonetic-speller');
  await expect(page.locator('code.output').first()).toHaveText('Lima Uniform Mike India Dash Four Two');
  await page.getByRole('checkbox', { name: /ICAO radio digits/ }).check();
  await expect(page.locator('code.output').first()).toHaveText('Lima Uniform Mike India Dash Fower Two');
});
test('SemVer bump calculator computes minor and breaking major bumps', async ({ page }) => {
  await open(page, '/semver-bump-calculator');
  await expect(page.locator('.stat').first()).toContainText('1.5.0');
  await expect(page.locator('.stat').nth(1)).toContainText('MINOR');
  await page.getByRole('button', { name: 'Breaking major', exact: true }).click();
  await expect(page.locator('.stat').first()).toContainText('2.0.0');
  await expect(page.locator('pre.output')).toContainText('### Breaking Changes');
});
test('emergency fund calculator computes 6-month target and progress bar', async ({ page }) => {
  await open(page, '/emergency-fund-calculator');
  await expect(page.locator('.stat')).toContainText('18,000.00');
  await expect(page.locator('[role="progressbar"]')).toBeVisible();
  await expect(page.locator('table tbody tr').first()).toBeVisible();
});
test('projectile motion simulator solves 45-degree launch and plots SVG trajectory', async ({ page }) => {
  await open(page, '/projectile-motion-simulator');
  await expect(page.locator('.stat').first()).toContainText('40.79');
  await expect(page.locator('.stat').nth(1)).toContainText('10.20');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('JSON to TypeScript generator switches to Zod and exports .ts file', async ({ page }) => {
  await open(page, '/json-to-typescript');
  await expect(page.locator('pre.output')).toContainText('export interface');
  await page.getByRole('button', { name: 'Zod', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('z.object(');
  const file = await download(page, /Download .ts/);
  expect(file.toString()).toContain("from 'zod'");
});
test('list comparator finds intersection, switches to union, and exports CSV', async ({ page }) => {
  await open(page, '/list-comparator');
  await expect(page.locator('pre.output')).toContainText('banana');
  await page.getByRole('tab', { name: /Union/ }).click();
  await expect(page.locator('pre.output')).toContainText('elderberry');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('apple');
});
test('margin vs markup calculator solves cost-price and exports CSV', async ({ page }) => {
  await open(page, '/margin-markup-calculator');
  await expect(page.locator('.stat').first()).toContainText('40');
  await expect(page.locator('.stat').nth(1)).toContainText('66.67');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('60');
});
test('audio filesize calculator estimates 5-min CD WAV and exports CSV', async ({ page }) => {
  await open(page, '/audio-filesize-calculator');
  await expect(page.locator('.stat')).toContainText('52.92');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('MP3');
});
test('eDPI sensitivity calculator computes Valorant eDPI and cm/360', async ({ page }) => {
  await open(page, '/edpi-sensitivity-calculator');
  await expect(page.locator('.stat').first()).toContainText('280');
  await expect(page.locator('.stat').nth(1)).toContainText('46.65');
  await expect(page.locator('.table-scroll tbody tr')).toHaveCount(8);
});
test('number to words formats check-writing amount and switches to ordinal', async ({ page }) => {
  await open(page, '/number-to-words');
  await expect(page.locator('code.output')).toContainText('One thousand two hundred thirty-four and 56/100 dollars');
  await page.getByRole('button', { name: 'Ordinal words', exact: true }).click();
  await expect(page.locator('code.output')).toContainText('thirty-fourth');
});
test('tailwind color shades builds 11 OKLCH stops and exports @theme CSS', async ({ page }) => {
  await open(page, '/tailwind-color-shades');
  await expect(page.locator('pre.output')).toContainText('--color-brand-600: #4f46e5;');
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('"50": "#f3f5ff"');
  const file = await download(page, /Download .json/);
  expect(file.toString()).toContain('"950"');
});
test('CSS blob generator outputs 8-value border-radius and exports .css', async ({ page }) => {
  await open(page, '/css-blob-generator');
  await expect(page.locator('.output')).toContainText('30% 70% 70% 30% / 30% 30% 70% 70%');
  await page.getByRole('button', { name: 'Pebble', exact: true }).click();
  await expect(page.locator('.output')).not.toContainText('30% 70% 70% 30% / 30% 30% 70% 70%');
  const file = await download(page, /Download .css/);
  expect(file.toString()).toContain('border-radius:');
});
test('URL extractor parses links, strips UTM params, and exports CSV', async ({ page }) => {
  await open(page, '/url-extractor');
  await expect(page.locator('.stat').first()).toContainText('5');
  await page.getByRole('checkbox', { name: /Strip UTM/ }).check();
  await expect(page.locator('.stat').nth(1)).toContainText('3');
  await page.getByRole('button', { name: 'CSV', exact: true }).click();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Domain');
});
test('smart quotes converter straightens typography and counts replacements', async ({ page }) => {
  await open(page, '/smart-quotes-converter');
  await expect(page.locator('.stat')).toContainText('8');
  await expect(page.locator('pre.output')).toContainText('"Hello, world!"');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('"Hello, world!"');
});
test('lease vs buy car calculator compares 36-month net costs and exports CSV', async ({ page }) => {
  await open(page, '/lease-vs-buy-car');
  await expect(page.locator('.stat')).toContainText('553.26');
  await expect(page.locator('.table-scroll table')).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('21450.49');
});
test('reading time calculator estimates reading and speaking durations', async ({ page }) => {
  await open(page, '/reading-time-calculator');
  await expect(page.locator('.stat').first()).toBeVisible();
  await page.getByRole('button', { name: 'By word count', exact: true }).click();
  await page.getByLabel('Word count', { exact: true }).fill('1500');
  await expect(page.locator('.stat').nth(1)).toContainText('11');
});
test('word counter counts abbreviations safely and shows keyword density', async ({ page }) => {
  await open(page, '/word-counter');
  await page.getByLabel('Your text', { exact: true }).fill('Dr. Smith paid $3.14 for coffee and coffee today. Coffee helps.');
  await expect(page.locator('.stat').first()).toContainText('11');
  await expect(page.locator('.stat').nth(2)).toContainText('2');
  await expect(page.locator('.table-scroll').last()).toContainText('coffee');
});
test('hypergeometric calculator computes 52-card Ace odds and renders SVG chart', async ({ page }) => {
  await open(page, '/hypergeometric-calculator');
  await expect(page.locator('.stat')).toContainText('29.95%');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  await page.getByRole('tab', { name: 'Deck shuffler & draw', exact: true }).click();
  await page.getByRole('button', { name: 'Shuffle & draw', exact: true }).click();
  await expect(page.locator('#panel-shuffler')).toBeVisible();
});
test('recipe scaler scales pancakes 4 to 6 servings with fractions and grams', async ({ page }) => {
  await open(page, '/recipe-scaler');
  await expect(page.locator('.stat').first()).toContainText('1.5×');
  await expect(page.locator('pre.output')).toContainText('2 1/4 cups all-purpose flour (~270 g)');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('2 1/4 cups');
});
test('aspect ratio calculator reduces 1920x1080 to 16:9 and renders CSS snippet', async ({ page }) => {
  await open(page, '/aspect-ratio-calculator');
  await expect(page.locator('.stat').first()).toContainText('16:9');
  await expect(page.locator('code.output').first()).toContainText('aspect-ratio: 16 / 9;');
  await expect(page.locator('.table-scroll table')).toContainText('1280');
});
test('cycling FTP zones computes 7 Coggan zones and exports CSV', async ({ page }) => {
  await open(page, '/cycling-ftp-zones');
  await expect(page.locator('.stat').first()).toContainText('250');
  await expect(page.locator('.stat').nth(1)).toContainText('3.33');
  await expect(page.locator('.table-scroll tbody tr')).toHaveCount(7);
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Z2');
});
test('final grade calculator solves required exam score and displays matrix', async ({ page }) => {
  await open(page, '/final-grade-calculator');
  await expect(page.locator('.stat')).toContainText('99.33');
  await expect(page.locator('code.output')).toContainText('(90 - 86');
  await expect(page.locator('.table-scroll tbody tr').first()).toBeVisible();
});
test('auto loan calculator computes monthly payment and exports CSV schedule', async ({ page }) => {
  await open(page, '/auto-loan-calculator');
  await expect(page.locator('.stat')).toContainText('516.25');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('516.25');
});
test('tap tempo BPM shows 120 BPM delay durations in ms and Hz', async ({ page }) => {
  await open(page, '/tap-tempo-bpm');
  await expect(page.locator('.stat strong')).toContainText('120');
  await expect(page.locator('.table-scroll table').first()).toContainText('500');
  await page.getByRole('button', { name: '140 BPM (Trap/Dubstep)', exact: true }).click();
  await expect(page.locator('.stat strong')).toContainText('140');
});
test('SVG blob generator builds organic Bezier path and exports .svg', async ({ page }) => {
  await open(page, '/svg-blob-generator');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  await expect(page.locator('pre.output')).toContainText('<svg');
  const file = await download(page, /Download .svg/);
  expect(file.toString()).toContain('M 199.43 52.77');
});
test('dual subtitle merger combines bilingual SRT tracks and exports .srt', async ({ page }) => {
  await open(page, '/dual-subtitle-merger');
  await expect(page.locator('pre.output')).toContainText('-->');
  const file = await download(page, /Download .srt/);
  expect(file.toString()).toContain('-->');
});
test('golden hour calculator computes New York solstice sunrise, sunset, and SVG arc', async ({ page }) => {
  await open(page, '/golden-hour-calculator');
  await expect(page.locator('.stat').first()).toContainText('15h 06m');
  await expect(page.locator('code.output').first()).toContainText('05:25');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('PDF page extractor loads a local PDF, selects page 1, and downloads a valid PDF', async ({ page }) => {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  doc.addPage([200, 200]);
  const bytes = Buffer.from(await doc.save());
  await open(page, '/pdf-page-extractor');
  await page.locator('#pdf-file-input').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.locator('.stat').first()).toContainText('2');
  await page.locator('#page-range-input').fill('1');
  await expect(page.locator('.stat').nth(1)).toContainText('1');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Extract & download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('bulk slug generator transliterates Vietnamese and deduplicates collisions', async ({ page }) => {
  await open(page, '/slug-generator');
  await expect(page.locator('pre.output')).toContainText('huong-dan-toi-uu-seo-2026');
  await expect(page.locator('pre.output')).toContainText('tips-and-tricks-for-fast-web-apps-2');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toContain('huong-dan-toi-uu-seo-2026');
});
test('freelance rate calculator computes minimum hourly and day rates and exports CSV', async ({ page }) => {
  await open(page, '/freelance-rate-calculator');
  await expect(page.locator('.stat').first()).toContainText('122.32');
  await expect(page.locator('.stat').nth(1)).toContainText('978.60');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('146300');
});
test('reverse proxy config generator renders Nginx and Caddy configs', async ({ page }) => {
  await open(page, '/reverse-proxy-config');
  await expect(page.locator('pre.output')).toContainText('server_name app.example.com;');
  await page.getByRole('tab', { name: 'Caddy', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('reverse_proxy');
});
test('UTM link builder constructs tagged URL and adds presets to bulk CSV', async ({ page }) => {
  await open(page, '/utm-link-builder');
  await expect(page.locator('code.output').first()).toContainText('utm_source=newsletter');
  await page.getByRole('button', { name: 'Add all 5 presets', exact: true }).click();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('utm_campaign=');
});
test('redirect rule generator outputs Cloudflare _redirects and Apache .htaccess', async ({ page }) => {
  await open(page, '/redirect-rule-generator');
  await expect(page.locator('pre.output')).toContainText('/old-blog /blog 301');
  await page.getByRole('tab', { name: 'Apache .htaccess', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('RewriteEngine On');
});
test('nether portal calculator converts Overworld 800, 64, -400 to Nether 100, 64, -50', async ({ page }) => {
  await open(page, '/nether-portal-calculator');
  await expect(page.locator('.stat')).toContainText('100, 64, -50');
  await expect(page.locator('code.output').first()).toContainText('/tp 100 64 -50');
});
test('expense splitter settles $420 trip in 2 transfers and exports CSV', async ({ page }) => {
  await open(page, '/expense-splitter');
  await expect(page.locator('.stat').first()).toContainText('420.00');
  await expect(page.locator('.stat').nth(1)).toHaveText('2');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Cara');
});
test('combinatorics calculator computes exact C(52,5) and P(52,5) with BigInt', async ({ page }) => {
  await open(page, '/combinatorics-calculator');
  await expect(page.locator('body')).toContainText('2,598,960');
  await expect(page.locator('body')).toContainText('311,875,200');
  await page.getByRole('button', { name: '6/49 Lottery (49, 6)', exact: true }).click();
  await expect(page.locator('body')).toContainText('13,983,816');
});
test('JSON to Go/Rust generator switches to Rust Serde and exports .rs', async ({ page }) => {
  await open(page, '/json-to-go-rust');
  await expect(page.locator('pre.output')).toContainText('struct');
  await page.getByRole('tab', { name: 'Rust Serde', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('#[derive(');
  const file = await download(page, /Download .rs/);
  expect(file.toString()).toContain('Deserialize');
});
test('molar mass calculator computes H2O and C6H12O6 and exports CSV', async ({ page }) => {
  await open(page, '/molar-mass-calculator');
  await expect(page.locator('.stat')).toContainText('18.015');
  await page.getByRole('button', { name: 'Glucose (C6H12O6)', exact: true }).click();
  await expect(page.locator('.stat')).toContainText('180.156');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Carbon');
});
test('PDF rotator loads a local PDF, rotates +90°, and downloads a valid PDF', async ({ page }) => {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.addPage([200, 300]);
  const bytes = Buffer.from(await doc.save());
  await open(page, '/pdf-rotator');
  await page.locator('#pdf-rotate-input').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.locator('.stat').first()).toContainText('1');
  await page.getByRole('button', { name: '+90° CW', exact: true }).click();
  await expect(page.locator('.stat').nth(1)).toContainText('1');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Rotate & download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('password strength checker scores weak vs 16-char mixed demos locally', async ({ page }) => {
  await open(page, '/password-strength-checker');
  await page.getByRole('button', { name: 'Common + digits', exact: true }).click();
  await expect(page.locator('[role="progressbar"]')).toBeVisible();
  await page.getByRole('button', { name: '16-char mixed', exact: true }).click();
  await expect(page.locator('.stat').first()).toContainText('104');
});
test('timecard calculator totals 40h week and exports CSV', async ({ page }) => {
  await open(page, '/timecard-calculator');
  await expect(page.locator('.stat').first()).toContainText('40');
  await expect(page.locator('.stat').nth(1)).toContainText('1,000');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Mon');
});
test('DCA calculator compares Lump Sum vs DCA with SVG chart and exports CSV', async ({ page }) => {
  await open(page, '/dca-calculator');
  await expect(page.locator('.stat').first()).toContainText('25,907.10');
  await expect(page.locator('.stat').nth(1)).toContainText('25,348.23');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('25907.10');
});
test('SVG color replacer detects 4 colors, converts to currentColor, and exports .svg', async ({ page }) => {
  await open(page, '/svg-color-replacer');
  await expect(page.locator('.stat').first()).toContainText('4');
  await page.getByRole('button', { name: 'To currentColor', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('currentColor');
  const file = await download(page, /Download .svg/);
  expect(file.toString()).toContain('currentColor');
});
test('subnet CIDR calculator parses IPv4 /24, switches to IPv6 /48, and exports CSV', async ({ page }) => {
  await open(page, '/subnet-cidr-calculator');
  await expect(page.locator('.stat').first()).toContainText('192.168.1.0');
  await expect(page.locator('.stat').nth(3)).toContainText('254');
  await page.getByRole('button', { name: 'IPv6 site 2001:db8::/48', exact: true }).click();
  await expect(page.locator('.stat').first()).toContainText('2001:db8::/48');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('2001:db8');
});
test('subtitle CPS checker flags Netflix sample issues and exports CSV QA report', async ({ page }) => {
  await open(page, '/subtitle-cps-checker');
  await expect(page.locator('.stat').first()).toContainText('60%');
  await expect(page.locator('.stat').nth(4)).toContainText('23.3');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('CPS');
});
test('gitignore generator selects default stacks and downloads .gitignore', async ({ page }) => {
  await open(page, '/gitignore-generator');
  await expect(page.locator('.stat').first()).toContainText('4');
  await expect(page.locator('pre.output')).toContainText('node_modules');
  const file = await download(page, /Download .gitignore/);
  expect(file.toString()).toContain('.env');
});
test('Bayes theorem calculator solves base-rate example with SVG diagram', async ({ page }) => {
  await open(page, '/bayes-theorem-calculator');
  await expect(page.locator('.stat').first()).toContainText('16.67%');
  await expect(page.locator('.stat').nth(1)).toContainText('5.94%');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('drip irrigation calculator computes 30-min runtime and exports CSV plan', async ({ page }) => {
  await open(page, '/drip-irrigation-calculator');
  await expect(page.locator('.stat')).toContainText('30');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Total emitters,20');
});
test('SERP snippet preview measures pixel width and exports escaped meta tags', async ({ page }) => {
  await open(page, '/serp-snippet-preview');
  await expect(page.locator('[role="progressbar"]').first()).toBeVisible();
  await expect(page.locator('pre.output')).toContainText('<meta name="description"');
});
test('aquarium calculator computes 40 gal Breeder net volume, weight, and heater W', async ({ page }) => {
  await open(page, '/aquarium-volume-calculator');
  await expect(page.locator('.stat').first()).toContainText('34.41');
  await expect(page.locator('.stat').nth(1)).toContainText('404.5');
  await expect(page.locator('.stat').nth(2)).toContainText('150');
});
test('sourdough calculator computes 885 g loaf at exact 75% true hydration', async ({ page }) => {
  await open(page, '/sourdough-calculator');
  await expect(page.locator('.stat').first()).toContainText('885');
  await expect(page.locator('.stat').nth(1)).toContainText('75');
});
test('API key generator creates 21-char NanoIDs with 126-bit entropy client-side', async ({ page }) => {
  await open(page, '/api-key-generator');
  await expect(page.locator('.stat').first()).toContainText('126');
  await expect(page.locator('pre.output')).toBeVisible();
  await page.locator('#akg-tab-hex').click();
  await expect(page.locator('.stat').first()).toContainText('256');
  const file = await download(page, /Download .txt/);
  expect(file.toString().trim().split('\n').length).toBeGreaterThanOrEqual(5);
});
test('color converter maps #4f46e5 to RGB, HSL, OKLCH and checks WCAG contrast', async ({ page }) => {
  await open(page, '/color-converter');
  await expect(page.locator('code.output').first()).toContainText('#4f46e5');
  await expect(page.locator('body')).toContainText('rgb(79, 70, 229)');
  await expect(page.locator('body')).toContainText('oklch(0.511 0.230 277.0)');
});
test('invisible char remover detects BOM, ZWSP, NBSP, soft hyphen and LRM', async ({ page }) => {
  await open(page, '/invisible-char-remover');
  await expect(page.locator('.stat').first()).toContainText('5');
  await expect(page.locator('pre.output')).toContainText('Hello World!');
  const file = await download(page, /Download .txt/);
  expect(file.toString()).toBe('Hello  World!');
});
test('one-rep max calculator computes 7 formulas and exports CSV training table', async ({ page }) => {
  await open(page, '/one-rep-max-calculator');
  await expect(page.locator('.stat').first()).toContainText('11');
  await expect(page.locator('.table-scroll tbody tr').first()).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Epley');
});
test('tire size calculator compares 205/55R16 vs 225/45R17 with SVG overlay', async ({ page }) => {
  await open(page, '/tire-size-calculator');
  await expect(page.locator('.stat').first()).toContainText('0.38');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  await expect(page.locator('[role="status"]')).toContainText('±3%');
});
test('chess clock switches turns, increments moves, and supports pause/reset', async ({ page }) => {
  await open(page, '/chess-clock');
  await expect(page.locator('button[data-player="white"] [role="timer"]')).toContainText('03:00');
  await page.locator('button[data-player="white"]').click();
  await expect(page.locator('[role="status"]')).toContainText('Black');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('[role="status"]')).toContainText('Paused');
});
test('CSS clamp calculator computes fluid typography rule and renders SVG curve', async ({ page }) => {
  await open(page, '/css-clamp-calculator');
  await expect(page.locator('code.output').first()).toContainText('clamp(1rem, 0.6667rem + 1.6667vw, 2rem)');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('CSS triangle generator outputs border trick and clip-path CSS', async ({ page }) => {
  await open(page, '/css-triangle-generator');
  await expect(page.locator('pre.output')).toContainText('border-width: 0 20px 24px 20px;');
  await page.getByRole('tab', { name: 'clip-path', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('clip-path: polygon(');
  const file = await download(page, /Download .css/);
  expect(file.toString()).toContain('clip-path:');
});
test('number base converter maps 255 to binary, octal, and hex with BigInt', async ({ page }) => {
  await open(page, '/base-converter');
  await expect(page.locator('code.output').first()).toContainText('1111 1111');
  await expect(page.locator('body')).toContainText('377');
  await expect(page.locator('body')).toContainText('FF');
});
test('salary to hourly converter computes $50/hr annual and effective rate', async ({ page }) => {
  await open(page, '/salary-hourly-converter');
  await expect(page.locator('.stat')).toContainText('104,000.00');
  await expect(page.locator('body')).toContainText('55.32');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('104000');
});
test('PDF page numbers stamps a local 2-page PDF and downloads a valid PDF', async ({ page }) => {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]);
  doc.addPage([300, 400]);
  const bytes = Buffer.from(await doc.save());
  await open(page, '/pdf-page-numbers');
  await page.locator('#pdf-number-input').setInputFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.locator('.stat').first()).toContainText('2');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add numbers & download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('cubic-bezier generator renders draggable SVG handles and outputs CSS rules', async ({ page }) => {
  await open(page, '/cubic-bezier-generator');
  await expect(page.locator('svg[role="group"]')).toBeVisible();
  await expect(page.locator('code.output').first()).toContainText('cubic-bezier(');
  await page.getByRole('button', { name: 'Ease Out Back', exact: true }).click();
  await expect(page.locator('code.output').first()).toContainText('1.56');
});
test('font stack previewer switches stacks and outputs CSS rule', async ({ page }) => {
  await open(page, '/font-stack-previewer');
  await expect(page.locator('pre.output')).toContainText('font-family:');
  await page.getByRole('button', { name: /Monospace Code/ }).click();
  await expect(page.locator('pre.output')).toContainText('monospace');
});
test('color blindness simulator evaluates red/green collapse under deuteranopia', async ({ page }) => {
  await open(page, '/color-blindness-simulator');
  await expect(page.locator('pre.output')).toContainText('--color-');
  await expect(page.locator('body')).toContainText('21.1');
});
test('elevation shadows switches scales and exports CSS custom properties', async ({ page }) => {
  await open(page, '/elevation-shadows');
  await expect(page.locator('code.output')).toContainText('box-shadow:');
  await page.getByRole('tab', { name: 'Tailwind', exact: true }).click();
  await expect(page.locator('pre.output')).toContainText('--shadow-');
});
test('prime factorization calculator factors 360 and solves GCD/LCM(12,18,24)', async ({ page }) => {
  await open(page, '/prime-gcd-lcm-calculator');
  await expect(page.locator('code.output').first()).toContainText('2³');
  await expect(page.locator('.stat').nth(1)).toContainText('24');
  await page.getByRole('tab', { name: 'GCD & LCM', exact: true }).click();
  await expect(page.locator('.stat').first()).toContainText('6');
  await expect(page.locator('.stat').nth(1)).toContainText('72');
});
test('matrix calculator computes 3x3 determinant -1, trace 5, rank 3, and inverse', async ({ page }) => {
  await open(page, '/matrix-calculator');
  await expect(page.locator('.stat').first()).toContainText('-1');
  await expect(page.locator('.stat').nth(1)).toContainText('5');
  await expect(page.locator('.stat').nth(2)).toContainText('3');
});
test('timecode calculator converts 24fps and 29.97 drop-frame SMPTE benchmarks', async ({ page }) => {
  await open(page, '/timecode-calculator');
  await expect(page.locator('code.output')).toHaveText('00:01:30:00');
  await expect(page.locator('.stat').nth(1)).toContainText('2,160');
  await page.getByRole('button', { name: 'Load 29.97 DF (00:10:00;00)', exact: true }).click();
  await expect(page.locator('.stat').nth(1)).toContainText('17,982');
});
test('debt payoff planner compares Avalanche vs Snowball with SVG curve and CSV', async ({ page }) => {
  await open(page, '/debt-payoff-calculator');
  await expect(page.locator('.stat').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('2,238.32');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('Avalanche');
});
test('video storage calculator estimates 1h 4K30 stream and exports CSV', async ({ page }) => {
  await open(page, '/video-storage-calculator');
  await expect(page.locator('.stat').first()).toContainText('18.086');
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('ProRes');
});
test('mortgage payoff calculator computes $142,993.01 saved with SVG chart', async ({ page }) => {
  await open(page, '/mortgage-payoff-calculator');
  await expect(page.locator('.stat').first()).toContainText('142,993.01');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('350000');
});
test('tone generator shows 440 Hz A4, waveform SVG, and exports .wav', async ({ page }) => {
  await open(page, '/tone-generator');
  await expect(page.locator('.stat').first()).toContainText('440');
  await expect(page.locator('.stat').nth(1)).toContainText('A4');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download .wav/);
  expect(file.subarray(0, 4).toString()).toBe('RIFF');
});
test('graph paper PDF renders dot-grid SVG preview and downloads valid PDF', async ({ page }) => {
  await open(page, '/graph-paper-pdf');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  await expect(page.locator('code.output')).toHaveText('dot-grid-a4-5mm.pdf');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('garden spacing planner computes 72 lettuce plants, SVG bed map, and CSV', async ({ page }) => {
  await open(page, '/garden-spacing-planner');
  await expect(page.locator('.stat').first()).toContainText('72');
  await expect(page.locator('.stat').nth(1)).toContainText('32.00');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download .csv/);
  expect(file.toString()).toContain('72');
});
test('cash receipt generator computes sample totals and exports valid PDF', async ({ page }) => {
  await open(page, '/cash-receipt-generator');
  await expect(page.locator('.stat').first()).toContainText('130.00');
  await expect(page.locator('.stat').nth(1)).toContainText('122.85');
  await expect(page.locator('.stat').nth(2)).toContainText('7.15');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('circle PFP cropper renders sample portrait canvas and exposes PNG download', async ({ page }) => {
  await open(page, '/circle-pfp-cropper');
  await expect(page.locator('.stat').first()).toContainText('512');
  const link = page.getByRole('link', { name: /Download \.png/i });
  await expect(link).toBeVisible();
  const pending = page.waitForEvent('download');
  await link.click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
test('youtube timestamp validator validates chapters and exports .txt', async ({ page }) => {
  await open(page, '/youtube-timestamp-validator');
  await expect(page.locator('.stat').first()).toContainText('5');
  await expect(page.locator('.stat').nth(1)).toContainText('Valid');
  await expect(page.locator('.stat').nth(3)).toContainText('12:30');
  const file = await download(page, /Download \.txt/i);
  expect(file.toString()).toContain('0:00');
});
test('interval ear trainer switches between quiz and reference keyboard', async ({ page }) => {
  await open(page, '/interval-ear-trainer');
  await expect(page.locator('.stat').first()).toContainText('0 / 0');
  await page.getByRole('tab', { name: /Reference keyboard/i }).click();
  await expect(page.getByRole('button', { name: /P5/i }).first()).toBeVisible();
});
test('csv to json sql converts sample data and downloads output', async ({ page }) => {
  await open(page, '/csv-to-json-sql');
  await expect(page.locator('pre.output')).toBeVisible();
  await expect(page.locator('.table-scroll table')).toBeVisible();
  const file = await download(page, /Download \.(json|sql)/i);
  expect(file.length).toBeGreaterThan(10);
});
test('regex find replace transforms sample lines and downloads .txt', async ({ page }) => {
  await open(page, '/regex-find-replace');
  await expect(page.locator('.stat').first()).toContainText('3');
  await expect(page.locator('.stat').nth(1)).toContainText('3');
  await page.getByRole('tab', { name: /Highlighted matches/i }).click();
  await expect(page.locator('mark').first()).toBeVisible();
  const file = await download(page, /Download \.txt/i);
  expect(file.toString()).toContain('Lovelace, Ada');
});
test('word frequency analyzer counts n-grams and downloads CSV', async ({ page }) => {
  await open(page, '/word-frequency-analyzer');
  await expect(page.locator('.table-scroll table')).toBeVisible();
  await page.getByRole('tab', { name: /2-grams/i }).click();
  await expect(page.locator('.table-scroll table tbody tr').first()).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain(',');
});
test('options payoff calculator computes Bull Call Spread metrics and SVG diagram', async ({ page }) => {
  await open(page, '/options-payoff-calculator');
  await expect(page.locator('.stat').first()).toContainText('600.00');
  await expect(page.locator('.stat').nth(1)).toContainText('400.00');
  await expect(page.locator('.stat').nth(2)).toContainText('104.00');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('104');
});
test('pdf page resizer creates sample PDF and exports resized A4 PDF', async ({ page }) => {
  await open(page, '/pdf-page-resizer');
  await page.getByRole('button', { name: /Create sample multi-size PDF/i }).click();
  await expect(page.locator('.stat').first()).toContainText('4');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Resize & download PDF/i }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('carousel image splitter renders sample panorama and exposes slide download', async ({ page }) => {
  await open(page, '/carousel-image-splitter');
  await expect(page.locator('.stat').first()).toContainText('3240');
  await expect(page.locator('.stat').nth(2)).toContainText('3');
  const link = page.getByRole('link', { name: /slide-01\.png/i });
  await expect(link).toBeVisible();
  const pending = page.waitForEvent('download');
  await link.click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
test('env file validator parses sample env and downloads masked example', async ({ page }) => {
  await open(page, '/env-file-validator');
  await expect(page.locator('.stat').first()).toContainText('13');
  await expect(page.locator('.stat').nth(1)).toContainText('1');
  await expect(page.locator('.table-scroll table')).toBeVisible();
  const file = await download(page, /Download \.example/i);
  expect(file.length).toBeGreaterThan(20);
});
test('css grid builder displays Classic Bento 4x3 and downloads CSS', async ({ page }) => {
  await open(page, '/css-grid-builder');
  await expect(page.locator('.stat').first()).toContainText('4×3');
  await expect(page.locator('.stat').nth(1)).toContainText('6');
  await expect(page.locator('.stat').nth(2)).toContainText('0');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('display: grid');
});
test('css flexbox playground renders live stage and downloads CSS', async ({ page }) => {
  await open(page, '/css-flexbox-playground');
  await expect(page.locator('.stat').first()).toBeVisible();
  await expect(page.locator('.stat').nth(1)).toContainText(/horizontal/i);
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('display: flex');
});
test('lorem ipsum generator produces placeholder text and downloads .txt', async ({ page }) => {
  await open(page, '/lorem-ipsum-generator');
  await expect(page.locator('pre.output')).toContainText(/Lorem ipsum/i);
  const file = await download(page, /Download \.txt/i);
  expect(file.toString()).toContain('Lorem ipsum');
});
test('quadratic equation solver computes exact roots and renders SVG parabola', async ({ page }) => {
  await open(page, '/quadratic-equation-solver');
  await expect(page.locator('.stat').first()).toContainText('3');
  await expect(page.locator('.stat').nth(1)).toContainText('1');
  await expect(page.locator('.stat').nth(2)).toContainText('2.5');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('minecraft circle generator plots 17x17 thin circle and downloads SVG', async ({ page }) => {
  await open(page, '/minecraft-circle-generator');
  await expect(page.locator('.stat').first()).toContainText('48');
  await expect(page.locator('.stat').nth(3)).toContainText('17');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.svg/i);
  expect(file.toString()).toContain('<svg');
});
test('packing slip creator computes sample totals and exports valid PDF', async ({ page }) => {
  await open(page, '/packing-slip-creator');
  await expect(page.locator('.stat').first()).toContainText('9');
  await expect(page.locator('.stat').nth(1)).toContainText('2');
  await expect(page.locator('.stat').nth(2)).toContainText('2.10');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('morse code translator encodes SOS RUNLUMI and exports WAV', async ({ page }) => {
  await open(page, '/morse-code-translator');
  await expect(page.locator('code.output').first()).toContainText('... --- ...');
  await expect(page.locator('.stat').first()).toContainText('60');
  const file = await download(page, /Download \.wav/i);
  expect(file.subarray(0, 4).toString()).toBe('RIFF');
});
test('cron expression explainer parses weekday 9am schedule and exports CSV', async ({ page }) => {
  await open(page, '/cron-expression-explainer');
  await expect(page.locator('.stat').first()).toContainText(/Valid/i);
  await expect(page.locator('.stat').nth(2)).toContainText('5');
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(20);
});
test('ieee754 float visualizer shows exact 0.1 binary32 hex and flips bits', async ({ page }) => {
  await open(page, '/ieee754-float-visualizer');
  await expect(page.locator('.stat').first()).toContainText(/Normal/i);
  await expect(page.locator('.stat').nth(1)).toContainText('0x3dcccccd');
  await page.locator('button[aria-label*="bit 0:"]').first().click();
  await expect(page.locator('.stat').nth(1)).not.toContainText('0x3dcccccd');
});
test('bitwise operator calculator computes 170 & 204 = 136 (0x88)', async ({ page }) => {
  await open(page, '/bitwise-operator-calculator');
  await expect(page.locator('.stat').first()).toContainText('136');
  await expect(page.locator('.stat').nth(1)).toContainText('0x88');
  await expect(page.locator('.stat').nth(2)).toContainText('2');
});
test('anagram palindrome checker verifies Dormitory vs Dirty room and switches tabs', async ({ page }) => {
  await open(page, '/anagram-palindrome-checker');
  await expect(page.locator('.stat').first()).toContainText(/Exact anagram/i);
  await page.getByRole('tab', { name: /Palindrome Checker/i }).click();
  await expect(page.locator('.stat').first()).toContainText(/Palindrome/i);
});
test('fuel economy trip splitter computes $36 total / $9 per person and exports CSV', async ({ page }) => {
  await open(page, '/fuel-economy-trip-splitter');
  await expect(page.locator('.stat').first()).toContainText('10.00');
  await expect(page.locator('.stat').nth(1)).toContainText('36.00');
  await expect(page.locator('.stat').nth(2)).toContainText('9.00');
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('36');
});
test('normal distribution visualizer shows 68.27% rule and SVG bell curve', async ({ page }) => {
  await open(page, '/normal-distribution-visualizer');
  await expect(page.locator('.stat').first()).toContainText('68.27');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(50);
});
test('pdf page reorder creates sample 6-page PDF, reverses, and downloads valid PDF', async ({
  page,
}) => {
  await open(page, '/pdf-page-reorder');
  await page.getByRole('button', { name: /Create sample 6-page PDF/i }).click();
  await expect(page.locator('.stat').first()).toContainText('6');
  await expect(page.locator('.stat').nth(1)).toContainText('6');
  await page.getByRole('button', { name: /Reverse order/i }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export & download PDF/i }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('image to ascii art renders sample canvas ASCII preview and downloads .txt', async ({
  page,
}) => {
  await open(page, '/image-to-ascii-art');
  await expect(page.locator('.stat').first()).toContainText('64');
  await expect(page.locator('pre.output').first()).toBeVisible();
  const file = await download(page, /Download \.txt/i);
  expect(file.length).toBeGreaterThan(100);
});
test('subtitle to transcript cleans sample SRT and downloads .txt', async ({ page }) => {
  await open(page, '/subtitle-to-transcript');
  await expect(page.locator('.stat').first()).toContainText('SRT');
  await expect(page.locator('.stat').nth(1)).toContainText('7');
  await expect(page.locator('.stat').nth(2)).toContainText('27');
  const file = await download(page, /Download \.txt/i);
  expect(file.length).toBeGreaterThan(30);
});
test('guitar fretboard visualizer shows A minor pentatonic and SVG fretboard', async ({ page }) => {
  await open(page, '/guitar-fretboard-visualizer');
  await expect(page.locator('.stat').first()).toContainText('A:');
  await expect(page.locator('.stat').nth(1)).toContainText('5');
  await expect(page.locator('.stat').nth(3)).toContainText('42');
  await expect(page.locator('svg[role="group"][aria-label]')).toBeVisible();
});
test('mock data generator builds deterministic rows and downloads JSON', async ({ page }) => {
  await open(page, '/mock-data-generator');
  await expect(page.locator('.stat').first()).toContainText('10');
  await expect(page.locator('pre.output').first()).toBeVisible();
  const file = await download(page, /Download \.json/i);
  expect(file.toString()).toContain('example.');
});
test('svg noise generator builds fractalNoise markup and downloads .svg', async ({ page }) => {
  await open(page, '/svg-noise-generator');
  await expect(page.locator('.stat').first()).toContainText('fractalNoise');
  await expect(page.locator('pre.output').first()).toContainText('feTurbulence');
  const file = await download(page, /Download \.svg/i);
  expect(file.toString()).toContain('<svg');
});
test('social char counter shows live multi-platform limits and thread splitter', async ({ page }) => {
  await open(page, '/social-char-counter');
  await expect(page.getByRole('progressbar', { name: /X \/ Twitter/i })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: /Bluesky/i })).toBeVisible();
  await page.getByRole('button', { name: /Thread splitter/i }).click();
  await expect(page.getByRole('button', { name: /Copy thread/i })).toBeVisible();
});
test('paper size comparator compares A4 vs US Letter with SVG overlay and CSV', async ({ page }) => {
  await open(page, '/paper-size-comparator');
  await expect(page.locator('.stat').first()).toContainText('210');
  await expect(page.locator('.stat').nth(2)).toContainText('96.7');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('A4');
});
test('image palette extractor loads Twilight Bauhaus swatches and downloads CSS', async ({
  page,
}) => {
  await open(page, '/image-palette-extractor');
  await expect(page.locator('.stat').first()).toContainText('6');
  await expect(page.locator('.stat').nth(1)).toContainText('#');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain(':root');
});
test('svg to png converter rasterizes sample emblem and downloads PNG', async ({ page }) => {
  await open(page, '/svg-to-png-converter');
  await expect(page.locator('canvas[role="img"]')).toBeVisible();
  const link = page.getByRole('link', { name: /Download \.png/i });
  await expect(link).toBeVisible();
  const pending = page.waitForEvent('download');
  await link.click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});
test('css clip path editor shows Hexagon area and downloads CSS', async ({ page }) => {
  await open(page, '/css-clip-path-editor');
  await expect(page.locator('.stat').first()).toContainText(/Polygon/i);
  await expect(page.locator('.stat').nth(1)).toContainText('6');
  await expect(page.locator('.stat').nth(2)).toContainText('64.5');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('clip-path:');
});
test('css filter playground renders Golden Hour split preview and downloads CSS', async ({
  page,
}) => {
  await open(page, '/css-filter-playground');
  await expect(page.locator('.stat').first()).toContainText('5');
  await expect(page.locator('.stat').nth(1)).toContainText('filter');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('filter:');
});
test('robots txt generator validates default rules and downloads robots.txt', async ({ page }) => {
  await open(page, '/robots-txt-generator');
  await expect(page.locator('.stat').first()).toContainText('3');
  await expect(page.locator('.stat').nth(1)).toContainText('9');
  const file = await download(page, /Download robots\.txt|Download \.txt/i);
  expect(file.toString()).toContain('User-agent:');
});
test('xml sitemap generator deduplicates sample URLs and downloads XML', async ({ page }) => {
  await open(page, '/xml-sitemap-generator');
  await expect(page.locator('.stat').first()).toContainText('6');
  await expect(page.locator('.stat').nth(1)).toContainText('1');
  const file = await download(page, /Download \.xml/i);
  expect(file.toString()).toContain('<urlset');
});
test('paint calculator optimizes sample room cans to $116 and exports CSV', async ({ page }) => {
  await open(page, '/paint-calculator');
  await expect(page.locator('.stat').first()).toContainText('417');
  await expect(page.locator('.stat').nth(1)).toContainText('2.29');
  await expect(page.locator('.stat').nth(3)).toContainText('116.00');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('116');
});
test('confidence interval calculator computes 95% t-interval and renders SVG error bar', async ({
  page,
}) => {
  await open(page, '/confidence-interval-calculator');
  await expect(page.locator('.stat').first()).toContainText('93.8083');
  await expect(page.locator('.stat').nth(1)).toContainText('6.1917');
  await expect(page.locator('.stat').nth(3)).toContainText('2.0639');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(50);
});
test('invoice pdf generator computes sample INV-2026-0108 totals and exports valid PDF', async ({
  page,
}) => {
  await open(page, '/invoice-pdf-generator');
  await expect(page.locator('.stat').first()).toContainText('2,100.00');
  await expect(page.locator('.stat').nth(1)).toContainText('2,059.00');
  await expect(page.locator('.stat').nth(2)).toContainText('1,559.00');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('vtt to srt converter cleans sample WebVTT and downloads .srt', async ({ page }) => {
  await open(page, '/vtt-to-srt-converter');
  await expect(page.locator('.stat').first()).toContainText('WebVTT → SRT');
  await expect(page.locator('.stat').nth(1)).toContainText('3');
  await expect(page.locator('.stat').nth(2)).toContainText('18');
  const file = await download(page, /Download \.srt/i);
  expect(file.toString()).toContain('-->');
});
test('unix timestamp converter converts 1700000000 to ISO-8601 UTC', async ({ page }) => {
  await open(page, '/unix-timestamp-converter');
  await expect(
    page.locator('.stat').filter({ hasText: '2023-11-14T22:13:20.000Z' }),
  ).toHaveCount(1);
  await expect(page.locator('.stat').filter({ hasText: 'Safe (Int32)' })).toHaveCount(1);
});
test('css glassmorphism generator renders frosted card preview and downloads CSS', async ({
  page,
}) => {
  await open(page, '/css-glassmorphism-generator');
  await expect(page.locator('.stat').first()).toBeVisible();
  await expect(page.locator('pre.output').first()).toContainText('backdrop-filter');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('backdrop-filter');
});
test('ecommerce landed cost calculator computes $16.93 COGS and exports CSV', async ({ page }) => {
  await open(page, '/ecommerce-landed-cost-calculator');
  await expect(page.locator('.stat').first()).toContainText('16.93');
  await expect(page.locator('.stat').nth(1)).toContainText('16,588.00');
  await expect(page.locator('.stat').nth(2)).toContainText('65.5');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(50);
});
test('fence material estimator computes 14 posts / 24 bags and exports CSV', async ({ page }) => {
  await open(page, '/fence-material-estimator');
  await expect(page.locator('.stat').first()).toContainText('14');
  await expect(page.locator('.stat').nth(1)).toContainText('40');
  await expect(page.locator('.stat').nth(2)).toContainText('230');
  await expect(page.locator('.stat').nth(3)).toContainText('24');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('14');
});
test('circle arc sector calculator solves r=10, 90° with SVG diagram', async ({ page }) => {
  await open(page, '/circle-arc-sector-calculator');
  await expect(page.locator('.stat').first()).toContainText('15.708');
  await expect(page.locator('.stat').nth(1)).toContainText('78.5398');
  await expect(page.locator('.stat').nth(2)).toContainText('14.1421');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('world clock meeting planner renders 4-city overlap heatmap and exports .ics', async ({
  page,
}) => {
  await open(page, '/world-clock-meeting-planner');
  await expect(page.locator('.stat').first()).toContainText('4 / 10');
  await expect(page.locator('.table-scroll table')).toBeVisible();
  const file = await download(page, /Download \.ics/i);
  expect(file.toString()).toContain('BEGIN:VCALENDAR');
});
test('ats resume builder checks sample resume and exports valid PDF', async ({ page }) => {
  await open(page, '/ats-resume-builder');
  await expect(page.locator('.stat').first()).toContainText('359');
  await expect(page.locator('.stat').nth(3)).toContainText('8 / 8');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const out = await readFile(await (await pending).path());
  expect(out.subarray(0, 5).toString()).toBe('%PDF-');
});
test('ambient soundscape mixer loads Rainy Study scene and snapshot code', async ({ page }) => {
  await open(page, '/ambient-soundscape-mixer');
  await expect(page.locator('.stat').first()).toContainText('5/8');
  await expect(page.locator('.stat').nth(2)).toContainText(/Rainy Study/i);
  await expect(page.locator('code.output').first()).toContainText('LUMI-MIX1:');
});
test('email address extractor deduplicates sample emails and exports CSV', async ({ page }) => {
  await open(page, '/email-address-extractor');
  await expect(page.locator('.stat').first()).toContainText('7');
  await expect(page.locator('.stat').nth(2)).toContainText('3');
  await expect(page.locator('.stat').nth(3)).toContainText('4');
  await page.getByRole('button', { name: /^CSV$/i }).click();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('@');
});
test('diceware passphrase generator creates 62-bit passphrases offline', async ({ page }) => {
  await open(page, '/diceware-passphrase-generator');
  await expect(page.locator('.stat').first()).toContainText('62.0');
  await expect(page.locator('.stat').nth(1)).toContainText('1,296');
  await page.locator('#dw-tab-manual').click();
  await page.getByRole('button', { name: /Load 6 sample rolls/i }).click();
  await expect(page.locator('#dw-output-panel')).toContainText('acorn');
});
test('compound interest visualizer computes $300,850.72 and renders SVG area chart', async ({
  page,
}) => {
  await open(page, '/compound-interest-visualizer');
  await expect(page.locator('.stat').first()).toContainText('300,850.72');
  await expect(page.locator('.stat').nth(2)).toContainText('183,600.45');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('300850');
});
test('fire retirement calculator computes $1M FIRE target and SVG chart', async ({ page }) => {
  await open(page, '/fire-retirement-calculator');
  await expect(page.locator('.stat').first()).toContainText('1,000,000');
  await expect(page.locator('.stat').nth(1)).toContainText('15.8');
  await expect(page.locator('.stat').nth(2)).toContainText('50.0');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('payment fee reverse calculator grosses up Stripe $100 to $103.30', async ({ page }) => {
  await open(page, '/payment-fee-reverse-calculator');
  await expect(page.locator('.stat').first()).toContainText('103.30');
  await expect(page.locator('.stat').nth(1)).toContainText('3.30');
  await expect(page.locator('.stat').nth(2)).toContainText('3.19');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('solar system sizer calculates Weekend Cabin array and SVG diagram', async ({ page }) => {
  await open(page, '/solar-system-sizer');
  await expect(page.locator('.stat').first()).toContainText('1,445');
  await expect(page.locator('.stat').nth(1)).toContainText('800');
  await expect(page.locator('.stat').nth(2)).toContainText('3.61');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(50);
});
test('raster to svg tracer traces botanical sample and downloads .svg', async ({ page }) => {
  await open(page, '/raster-to-svg-tracer');
  await expect(page.locator('.stat').first()).toBeVisible();
  await expect(page.locator('pre.output').first()).toContainText('<svg');
  const file = await download(page, /Download \.svg/i);
  expect(file.toString()).toContain('<path');
});
test('json minifier escaper minifies default JSON and switches to escape tab', async ({ page }) => {
  await open(page, '/json-minifier-escaper');
  await expect(page.locator('.stat').first()).toBeVisible();
  await expect(page.locator('pre.output').first()).toBeVisible();
  await page.getByRole('tab', { name: /^Escape$/i }).click();
  await expect(page.locator('pre.output').first()).toContainText('\\"');
});
test('cors header debugger flags wildcard credentials trap and generates Nginx config', async ({
  page,
}) => {
  await open(page, '/cors-header-debugger');
  await expect(page.locator('.stat').first()).toContainText(/BLOCKED/i);
  await expect(page.locator('.stat').nth(1)).toContainText(/Preflight/i);
  await page.getByRole('tab', { name: /Server Config Generator/i }).click();
  await expect(page.locator('pre.output').first()).toContainText('Access-Control-Allow-Origin');
});
test('css 3d cube playground shows True Isometric dimensions and downloads CSS', async ({ page }) => {
  await open(page, '/css-3d-cube-playground');
  await expect(page.locator('.stat').first()).toContainText('140');
  await expect(page.locator('.stat').nth(1)).toContainText('45');
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('transform');
});
test('text case converter converts sample title case and lists all 16 formats', async ({ page }) => {
  await open(page, '/text-case-converter');
  await expect(page.locator('.stat').first()).toContainText('13');
  await expect(page.locator('.table-scroll table')).toBeVisible();
  const file = await download(page, /Download \.txt/i);
  expect(file.toString()).toContain('API');
});
test('startup equity simulator models vesting dilution and renders two SVG charts', async ({
  page,
}) => {
  await open(page, '/startup-equity-simulator');
  await expect(page.locator('.stat').first()).toContainText('0.50');
  await expect(page.locator('.stat').nth(1)).toContainText('0.29');
  await expect(page.locator('.stat').nth(2)).toContainText('25,000');
  await expect(page.locator('svg[role="img"]')).toHaveCount(2);
});
test('saas metrics runway calculator forecasts Seed Bootstrapped ARR and SVG chart', async ({
  page,
}) => {
  await open(page, '/saas-metrics-runway-calculator');
  await expect(page.locator('.stat').first()).toContainText('491,251');
  await expect(page.locator('.stat').nth(1)).toContainText('16.0');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(100);
});
test('ohms law calculator solves 12V / 240 ohm = 50 mA with wheel SVG', async ({ page }) => {
  await open(page, '/ohms-law-calculator');
  await expect(page.locator('.stat').first()).toContainText('12');
  await expect(page.locator('.stat').nth(1)).toContainText('50');
  await expect(page.locator('.stat').nth(3)).toContainText('600');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
});
test('image to base64 converter encodes sample badge and exposes Data URI', async ({ page }) => {
  await open(page, '/image-to-base64-converter');
  await expect(page.locator('pre.output').first()).toContainText('data:image/');
  await expect(page.locator('.stat').first()).toBeVisible();
  const file = await download(page, /Download \.txt/i);
  expect(file.toString()).toContain('data:image/');
});
test('speaker stereo bass tester displays 60 Hz 5.72 m and exports stereo WAV', async ({ page }) => {
  await open(page, '/speaker-stereo-bass-tester');
  await expect(page.locator('.stat').nth(1)).toContainText('60');
  await expect(page.locator('.stat').nth(2)).toContainText('5.72');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download stereo \.wav/i);
  expect(file.subarray(0, 4).toString()).toBe('RIFF');
});
test('base64 encoder decoder encodes UTF-8 emoji sample cleanly', async ({ page }) => {
  await open(page, '/base64-encoder-decoder');
  await expect(page.locator('code.output').first()).toContainText('SGVsbG8sIFJ1bkx1bWkhIPCfmoA=');
  await expect(page.locator('.stat').first()).toContainText('20');
  await expect(page.locator('.stat').nth(1)).toContainText('28');
});
test('http status code reference lists 64 codes and filters retryable codes', async ({ page }) => {
  await open(page, '/http-status-code-reference');
  await expect(page.locator('.stat').first()).toContainText('64 / 64');
  await page.getByRole('button', { name: /Retryable/i }).click();
  await expect(page.locator('.stat').first()).toContainText('6 / 64');
});
test('css spring generator solves Snappy UI physics and downloads CSS', async ({ page }) => {
  await open(page, '/css-spring-generator');
  await expect(page.locator('.stat').first()).toContainText('0.577');
  await expect(page.locator('.stat').nth(2)).toContainText('818');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.css/i);
  expect(file.toString()).toContain('linear(');
});
test('drip dividend projector computes YoC and renders SVG snowball chart', async ({ page }) => {
  await open(page, '/drip-dividend-projector');
  await expect(page.locator('.stat').first()).toContainText('15,116.05');
  await expect(page.locator('.stat').nth(1)).toContainText('14.58');
  await expect(page.locator('.stat').nth(2)).toContainText('396,466.39');
  await expect(page.locator('svg[role="img"]')).toBeVisible();
  const file = await download(page, /Download \.csv/i);
  expect(file.length).toBeGreaterThan(100);
});
test('percentage calculator computes +25% change and reverse original', async ({ page }) => {
  await open(page, '/percentage-calculator');
  await expect(page.locator('.stat').first()).toContainText('25.00');
  await page.getByRole('tab', { name: /Reverse original/i }).click();
  await expect(page.locator('.stat').first()).toContainText('100.00');
  await expect(page.locator('.stat').nth(1)).toContainText('150.00');
});
test('fps sensitivity converter converts Valorant 0.35 to CS2 1.1136 and exports CSV', async ({
  page,
}) => {
  await open(page, '/fps-sensitivity-converter');
  await expect(page.locator('.stat').first()).toContainText('1.1136');
  await expect(page.locator('.stat').nth(1)).toContainText('46.65');
  const file = await download(page, /Download \.csv/i);
  expect(file.toString()).toContain('Valorant');
});
test('json-ld schema generator renders valid script tag and switches to Product', async ({ page }) => {
  await open(page, '/json-ld-schema-generator');
  await expect(page.locator('pre').first()).toContainText('application/ld+json');
  await page.getByRole('tab', { name: 'Product' }).click();
  await expect(page.locator('pre').first()).toContainText('"@type": "Product"');
});
test('ssl certificate decoder parses sample PEM chain offline', async ({ page }) => {
  await open(page, '/ssl-certificate-decoder');
  await expect(page.locator('.stat').first()).toContainText('2');
  await expect(page.locator('.stat').nth(1)).toContainText('PEM');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
});
test('linear equations solver renders 2x2 SVG coordinate plot', async ({ page }) => {
  await open(page, '/linear-equations-solver');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await page.getByRole('button', { name: /Gaussian/i }).first().click();
  await expect(page.locator('body')).toContainText('RREF');
});
test('rpg point-buy calculator shows Standard Array match and radar SVG', async ({ page }) => {
  await open(page, '/rpg-point-buy-calculator');
  await expect(page.locator('body')).toContainText('Standard Array match');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
});
test('date add subtract calculator renders milestone timeline SVG', async ({ page }) => {
  await open(page, '/date-add-subtract-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await page.getByRole('tab', { name: /Business days/i }).click();
  await expect(page.locator('body')).toContainText('Sat–Sun');
});
test('polaroid gallery frame maker renders canvas preview', async ({ page }) => {
  await open(page, '/polaroid-gallery-frame-maker');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Polaroid');
});
test('dark mode palette generator audits 15 WCAG pairs and exports CSS tokens', async ({ page }) => {
  await open(page, '/dark-mode-palette-generator');
  await expect(page.locator('.stat').first()).toContainText('15 / 15');
  await expect(page.locator('pre').first()).toContainText('--surface-0');
});
test('ev charging cost calculator plots CC-CV taper curve SVG', async ({ page }) => {
  await open(page, '/ev-charging-cost-calculator');
  await expect(page.locator('.stat').first()).toContainText('25');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
});
test('geometry 3d volume calculator computes cylinder specs and renders wireframe SVG', async ({
  page,
}) => {
  await open(page, '/geometry-3d-volume-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('785.3982');
});
test('noise color generator renders spectral slope SVG and downloads WAV loop', async ({ page }) => {
  await open(page, '/noise-color-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download seamless \.wav/i);
  expect(file.subarray(0, 4).toString()).toBe('RIFF');
});
test('pdf metadata stripper loads sample PDF and audits privacy risk', async ({ page }) => {
  await open(page, '/pdf-metadata-stripper');
  await page.getByRole('button', { name: /Load sample PDF/i }).click();
  await expect(page.locator('body')).toContainText('100');
});
test('inflation purchasing power calculator shows 2000 to 2025 CPI result and SVG chart', async ({
  page,
}) => {
  await open(page, '/inflation-purchasing-power-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('1,869.59');
});
test('led resistor voltage divider renders 4-band SVG and computes 160 ohm safe E24', async ({
  page,
}) => {
  await open(page, '/led-resistor-voltage-divider');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('160');
});
test('moon phase calendar renders SVG moon disc and Strawberry Moon illumination', async ({
  page,
}) => {
  await open(page, '/moon-phase-calendar');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Strawberry');
});
test('print css page simulator calculates A4 Report pagination and emits @page CSS', async ({
  page,
}) => {
  await open(page, '/print-css-page-simulator');
  await expect(page.locator('pre').first()).toContainText('@page');
  await expect(page.locator('body')).toContainText('180');
});
test('monitor pixel bleed tester displays 12 patterns and 3x3 defect map', async ({ page }) => {
  await open(page, '/monitor-pixel-bleed-tester');
  await expect(page.locator('body')).toContainText('Start fullscreen test');
  await expect(page.locator('body')).toContainText('3×3 panel defect map');
});
test('chmod permission calculator shows 755 and umask simulator', async ({ page }) => {
  await open(page, '/chmod-permission-calculator');
  await expect(page.locator('body')).toContainText('rwxr-xr-x');
  await expect(page.locator('body')).toContainText('chmod');
});
test('svg wave divider generator renders layered SVG and downloads .svg', async ({ page }) => {
  await open(page, '/svg-wave-divider-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download \.svg/i);
  expect(file.toString()).toContain('<svg');
});
test('vat gst tax calculator computes tax breakdown and renders chart SVG', async ({ page }) => {
  await open(page, '/vat-gst-tax-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('20%');
});
test('online metronome renders beat pulse SVG and controls', async ({ page }) => {
  await open(page, '/online-metronome');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Start metronome');
});
test('screenshot beautifier renders Canvas mockup preview', async ({ page }) => {
  await open(page, '/screenshot-beautifier');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download image');
});
test('mortgage amortization calculator renders PITI and balance SVG charts', async ({ page }) => {
  await open(page, '/mortgage-amortization-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('2,022.62');
});
test('treadmill pace converter renders incline tradeoff SVG and race splits', async ({ page }) => {
  await open(page, '/treadmill-pace-converter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('5K');
});
test('wcag contrast checker computes WCAG and APCA contrast ratios', async ({ page }) => {
  await open(page, '/wcag-contrast-checker');
  await expect(page.locator('body')).toContainText('APCA');
  await expect(page.locator('body')).toContainText('WCAG 2.1');
});
test('interactive periodic table renders 118 elements and Bohr shell SVG', async ({ page }) => {
  await open(page, '/interactive-periodic-table');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Fe');
});
test('sql formatter beautifier formats Postgres CTE preset and lints', async ({ page }) => {
  await open(page, '/sql-formatter-beautifier');
  await expect(page.locator('body')).toContainText('Quick SQL lint');
  await expect(page.locator('pre').first()).toContainText('SELECT');
});
test('board game scorekeeper renders leaderboard and race chart SVG', async ({ page }) => {
  await open(page, '/board-game-scorekeeper');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Live leaderboard');
});
test('pdf watermark tool renders live SVG page preview', async ({ page }) => {
  await open(page, '/pdf-watermark-tool');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Load sample 3-page PDF');
});
test('binaural beats mixer renders interference SVG and exports WAV', async ({ page }) => {
  await open(page, '/binaural-beats-mixer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download seamless \.wav/i);
  expect(file.subarray(0, 4).toString()).toBe('RIFF');
});
test('keyboard rollover tester renders 104-key matrix and QA export', async ({ page }) => {
  await open(page, '/keyboard-rollover-tester');
  await expect(page.locator('body')).toContainText('ANSI Full (104)');
  await expect(page.locator('body')).toContainText('QA report & export');
});
test('syllable counter haiku checker validates 5-7-5 Haiku preset', async ({ page }) => {
  await open(page, '/syllable-counter-haiku-checker');
  await expect(page.locator('body')).toContainText('Structure & line meter');
  await expect(page.locator('body')).toContainText('17');
});
test('elo rating calculator renders logistic curve SVG and Bo3 odds', async ({ page }) => {
  await open(page, '/elo-rating-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Best-of-N series');
});
test('espresso extraction calculator renders control chart SVG and 20% EY', async ({ page }) => {
  await open(page, '/espresso-extraction-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('20');
});
test('battery life runtime calculator renders discharge SVG and 3 modes', async ({ page }) => {
  await open(page, '/battery-life-runtime-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('IoT Duty Cycle');
});
test('exact age calculator renders birthday progress SVG and milestones', async ({ page }) => {
  await open(page, '/exact-age-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Planetary age table');
});
test('dna rna codon translator renders amino acid chart SVG and 6 frames', async ({ page }) => {
  await open(page, '/dna-rna-codon-translator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('ORF');
});
test('mesh gradient generator renders draggable nodes and CSS radial-gradient', async ({ page }) => {
  await open(page, '/mesh-gradient-generator');
  await expect(page.locator('body')).toContainText('radial-gradient');
  await expect(page.locator('body')).toContainText('Aurora Borealis');
});
test('roman numeral converter displays MCMXCIV for 1994', async ({ page }) => {
  await open(page, '/roman-numeral-converter');
  await expect(page.locator('#roman-numeral-input')).toHaveValue('MCMXCIV');
  await expect(page.locator('#roman-arabic-input')).toHaveValue('1994');
});
test('pizza dough calculator computes Neapolitan 1000g dough and SVG formula bar', async ({
  page,
}) => {
  await open(page, '/pizza-dough-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('606.1');
});
test('spin wheel picker renders weighted wheel SVG and spin button', async ({ page }) => {
  await open(page, '/spin-wheel-picker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Spin wheel');
});
test('rent vs buy calculator renders crossover SVG chart and break-even year', async ({ page }) => {
  await open(page, '/rent-vs-buy-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Break-even year');
});
test('barbell plate calculator renders loaded barbell SVG and 225 lb preset', async ({ page }) => {
  await open(page, '/barbell-plate-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('100');
});
test('json formatter tree viewer validates default JSON and shows tree tab', async ({ page }) => {
  await open(page, '/json-formatter-tree-viewer');
  await expect(page.locator('body')).toContainText('Valid JSON');
  await page.getByRole('tab', { name: /Tree Explorer/i }).click();
  await expect(page.locator('body')).toContainText('Expand all');
});
test('svg optimizer cleaner optimizes bloated sample and shows savings', async ({ page }) => {
  await open(page, '/svg-optimizer-cleaner');
  await expect(page.locator('body')).toContainText('Size savings');
  await expect(page.locator('img').first()).toBeVisible();
});
test('multi stopwatch lap recorder renders Runner A and split chart SVG', async ({ page }) => {
  await open(page, '/multi-stopwatch-lap-recorder');
  await expect(page.locator('body')).toContainText('Runner A');
  await page.getByRole('button', { name: 'Start all' }).click();
  await page.waitForTimeout(120);
  await page.getByRole('button', { name: 'Lap all running' }).click();
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
});
test('seamless tile pattern maker renders blueprint SVG and downloads .svg', async ({ page }) => {
  await open(page, '/seamless-tile-pattern-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  const file = await download(page, /Download \.svg/i);
  expect(file.toString()).toContain('<svg');
});
test('music staff tab sheet maker renders live vector page preview SVG', async ({ page }) => {
  await open(page, '/music-staff-tab-sheet-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download vector PDF');
});
test('coin lottery raffle picker renders coin SVG and switches modes', async ({ page }) => {
  await open(page, '/coin-lottery-raffle-picker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Lottery Numbers');
});
test('cornell notes pdf generator renders live SVG page preview', async ({ page }) => {
  await open(page, '/cornell-notes-pdf-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Cornell');
});
test('css specificity calculator ranks selector arena and renders chart SVG', async ({ page }) => {
  await open(page, '/css-specificity-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Winner');
});
test('music scale chord finder renders playable piano and circle of fifths', async ({ page }) => {
  await open(page, '/music-scale-chord-finder');
  await expect(page.locator('svg[role="group"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Circle of Fifths');
});
test('email subject spam checker renders 4-client inbox preview', async ({ page }) => {
  await open(page, '/email-subject-spam-checker');
  await expect(page.locator('body')).toContainText('Gmail');
  await expect(page.locator('body')).toContainText('Outlook');
});
test('svg path visualizer simplifier renders anatomy SVG and byte stats', async ({ page }) => {
  await open(page, '/svg-path-visualizer-simplifier');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Bounding');
});
test('ipa phonetic keyboard chart renders symbol composer and X-SAMPA', async ({ page }) => {
  await open(page, '/ipa-phonetic-keyboard-chart');
  await expect(page.locator('body')).toContainText('X-SAMPA');
  await expect(page.locator('body')).toContainText('U+');
});
test('printable grid wireframe paper renders live SVG preview', async ({ page }) => {
  await open(page, '/printable-grid-wireframe-paper');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('PDF');
});
test('spaced repetition flashcards renders SM-2 study deck and forecast SVG', async ({ page }) => {
  await open(page, '/spaced-repetition-flashcards');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('SM-2');
});
test('deck board joist calculator renders blueprint SVG and framing BOM', async ({ page }) => {
  await open(page, '/deck-board-joist-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Joist');
});
test('text code diff checker renders split diff view and minimap SVG', async ({ page }) => {
  await open(page, '/text-code-diff-checker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Side-by-Side');
});
test('roas cpa breakeven calculator renders profit curve SVG and KPIs', async ({ page }) => {
  await open(page, '/roas-cpa-breakeven-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('ROAS');
});
test('cocktail batch party scaler renders dispenser SVG and ABV readout', async ({ page }) => {
  await open(page, '/cocktail-batch-party-scaler');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Margarita');
  await expect(page.locator('body')).toContainText('ABV');
});
test('neumorphism shadow generator renders light vector SVG and CSS output', async ({ page }) => {
  await open(page, '/neumorphism-shadow-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('box-shadow');
});
test('html heading outline extractor renders distribution SVG and TOC export', async ({ page }) => {
  await open(page, '/html-heading-outline-extractor');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Markdown TOC');
});
test('bill of sale pdf generator renders legal words preview and vehicle sample', async ({ page }) => {
  await open(page, '/bill-of-sale-pdf-generator');
  await expect(page.locator('body')).toContainText('Twelve thousand four hundred fifty');
  await expect(page.locator('body')).toContainText('Alex Morgan');
});
test('screen refresh rate tester renders telemetry SVG and canvas bench', async ({ page }) => {
  await open(page, '/screen-refresh-rate-tester');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Hz');
});
test('purchase order pdf builder renders sample PO preview and grand total', async ({ page }) => {
  await open(page, '/purchase-order-pdf-builder');
  await expect(page.locator('body')).toContainText('PO-2026-1042');
  await expect(page.locator('body')).toContainText('12,562.40');
});
test('roommate rent splitter renders floor-block SVG and fair split totals', async ({ page }) => {
  await open(page, '/roommate-rent-splitter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('1,514.95');
});
test('yaml json converter renders live JSON output and type mix SVG', async ({ page }) => {
  await open(page, '/yaml-json-converter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('YAML');
  await expect(page.locator('body')).toContainText('JSON');
});
test('kana hangul character trainer renders chart explorer and tracing canvas', async ({ page }) => {
  await open(page, '/kana-hangul-character-trainer');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Hiragana');
  await expect(page.locator('body')).toContainText('Katakana');
  await expect(page.locator('body')).toContainText('Hangul');
});
test('icon stroke balance comparator renders keyline loupe and balance SVG', async ({ page }) => {
  await open(page, '/icon-stroke-balance-comparator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Balance');
});
test('screenshot redact blur tool renders interactive canvas and security notice', async ({ page }) => {
  await open(page, '/screenshot-redact-blur-tool');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Pixelate');
});
test('column to csv sql in converter renders SQL IN output and pipeline stats', async ({ page }) => {
  await open(page, '/column-to-csv-sql-in-converter');
  await expect(page.locator('body')).toContainText('SQL IN');
  await expect(page.locator('body')).toContainText('ORD-1042');
});
test('local kanban board renders columns, metrics, and flow SVG', async ({ page }) => {
  await open(page, '/local-kanban-board');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Backlog');
});
test('tournament bracket maker renders interactive bracket SVG', async ({ page }) => {
  await open(page, '/tournament-bracket-maker');
  await expect(page.locator('svg[role="group"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Esports');
});
test('json semantic diff viewer detects semantic changes ignoring key order', async ({ page }) => {
  await open(page, '/json-semantic-diff-viewer');
  await expect(page.locator('body')).toContainText('DIFFERENT');
  await expect(page.locator('body')).toContainText('RFC 6902');
});
test('reseller profit fee calculator renders breakdown SVG and 8 marketplaces', async ({ page }) => {
  await open(page, '/reseller-profit-fee-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('eBay');
  await expect(page.locator('body')).toContainText('Poshmark');
});
test('css accordion tabs generator renders live preview and code tabs', async ({ page }) => {
  await open(page, '/css-accordion-tabs-generator');
  await expect(page.locator('body')).toContainText('HTML');
  await expect(page.locator('body')).toContainText('CSS');
});
test('markdown styled pdf exporter renders live paper preview and RFC stats', async ({ page }) => {
  await open(page, '/markdown-styled-pdf-exporter');
  await expect(page.locator('body')).toContainText('Technical RFC');
  await expect(page.locator('body')).toContainText('PDF');
});
test('passport photo cropper sheet renders biometric canvas and presets', async ({ page }) => {
  await open(page, '/passport-photo-cropper-sheet');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('US Passport');
});
test('markdown table generator renders grid editor and GFM output', async ({ page }) => {
  await open(page, '/markdown-table-generator');
  await expect(page.locator('body')).toContainText('Pretty GFM');
  await expect(page.locator('body')).toContainText('Transpose');
});
test('click speed cps tester renders interactive pad and timeline SVG', async ({ page }) => {
  await open(page, '/click-speed-cps-tester');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('CPS');
});
test('resistor color code decoder renders axial SVG and 4.7 kOhm preset', async ({ page }) => {
  await open(page, '/resistor-color-code-decoder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('4.7');
});
test('stddev variance zscore calculator renders bell curve SVG and stats', async ({ page }) => {
  await open(page, '/stddev-variance-zscore-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Z-score');
});
test('sprite sheet packer generator renders atlas canvas and 10 demo sprites', async ({ page }) => {
  await open(page, '/sprite-sheet-packer-generator');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('128');
});
test('html table to css cards renders simulator and data-label HTML tab', async ({ page }) => {
  await open(page, '/html-table-to-css-cards');
  await expect(page.locator('body')).toContainText('data-label');
  await expect(page.locator('body')).toContainText('@container');
});
test('checkbook register pdf maker renders ledger balance and category SVG', async ({ page }) => {
  await open(page, '/checkbook-register-pdf-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('3,519.55');
});
test('wallpaper roll calculator renders strip elevation SVG and order count', async ({ page }) => {
  await open(page, '/wallpaper-roll-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Straight match');
});
test('unicode text styler reverser renders styled gallery and de-style mode', async ({ page }) => {
  await open(page, '/unicode-text-styler-reverser');
  await expect(page.locator('body')).toContainText('De-Style');
  await expect(page.locator('body')).toContainText('All Styles');
});
test('viewport ppi resolution detector renders comparison SVG and breakpoints', async ({ page }) => {
  await open(page, '/viewport-ppi-resolution-detector');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('PPI');
});
test('barcode generator svg png renders live barcode SVG and symbologies', async ({ page }) => {
  await open(page, '/barcode-generator-svg-png');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Code 128');
});
test('round robin schedule generator renders fixtures and standings tabs', async ({ page }) => {
  await open(page, '/round-robin-schedule-generator');
  await expect(page.locator('body')).toContainText('Indoor Soccer');
  await expect(page.locator('body')).toContainText('Standings');
});
test('csv filter dedupe sorter renders pipeline funnel SVG and CRM preset', async ({ page }) => {
  await open(page, '/csv-filter-dedupe-sorter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('CRM Contacts');
});
test('exif metadata viewer stripper loads sample EXIF and risk controls', async ({ page }) => {
  await open(page, '/exif-metadata-viewer-stripper');
  await expect(page.locator('body')).toContainText('Load sample JPEG');
  await expect(page.locator('body')).toContainText('ICC');
});
test('daily planner pdf maker renders scaled planner SVG preview', async ({ page }) => {
  await open(page, '/daily-planner-pdf-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Classic Time-Block');
});
test('stock cost basis calculator renders lot charts SVG and default average', async ({ page }) => {
  await open(page, '/stock-cost-basis-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('142.60');
});
test('markdown live split editor renders split view and export buttons', async ({ page }) => {
  await open(page, '/markdown-live-split-editor');
  await expect(page.locator('body')).toContainText('Split screen');
  await expect(page.locator('body')).toContainText('Download .md');
});
test('mental math speed drill renders setup controls and ready SVG chart', async ({ page }) => {
  await open(page, '/mental-math-speed-drill');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Start drill');
});
test('eisenhower priority matrix renders 4 quadrants and focus SVG', async ({ page }) => {
  await open(page, '/eisenhower-priority-matrix');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Do First');
  await expect(page.locator('body')).toContainText('Schedule');
});
test('aim reaction time benchmark renders arena and distribution SVG', async ({ page }) => {
  await open(page, '/aim-reaction-time-benchmark');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Visual Reaction');
});
test('xml json formatter validator validates SOAP preset and renders node mix SVG', async ({ page }) => {
  await open(page, '/xml-json-formatter-validator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Well-formed XML 1.0');
});
test('og social card image maker renders canvas studio and meta tags', async ({ page }) => {
  await open(page, '/og-social-card-image-maker');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('1200');
});
test('rainwater catchment calculator renders flow and 12-month SVGs', async ({ page }) => {
  await open(page, '/rainwater-catchment-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('114,000');
});
test('nda template pdf generator renders live Mutual NDA preview', async ({ page }) => {
  await open(page, '/nda-template-pdf-generator');
  await expect(page.locator('body')).toContainText('Mutual NDA');
  await expect(page.locator('body')).toContainText('Download PDF');
});
test('favicon tab previewer renders browser tabs and contrast audit', async ({ page }) => {
  await open(page, '/favicon-tab-previewer');
  await expect(page.locator('body')).toContainText('Adaptive badge');
  await expect(page.locator('body')).toContainText('92');
});
test('css scrollbar styler generator renders anatomy SVG and export tabs', async ({ page }) => {
  await open(page, '/css-scrollbar-styler-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Cross-Browser CSS');
});
test('gamepad stick drift tester renders drift demo and circularity SVGs', async ({ page }) => {
  await open(page, '/gamepad-stick-drift-tester');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Deadzone');
});
test('docker compose visual builder renders topology SVG and 100/100 stack', async ({ page }) => {
  await open(page, '/docker-compose-visual-builder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('compose.yaml');
});
test('toml json yaml converter renders live output and structure SVG', async ({ page }) => {
  await open(page, '/toml-json-yaml-converter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('TOML');
  await expect(page.locator('body')).toContainText('YAML');
});
test('boolean truth table generator renders K-Map and Quine-McCluskey SOP', async ({ page }) => {
  await open(page, '/boolean-truth-table-generator');
  await expect(page.locator('body')).toContainText('Karnaugh Map');
  await expect(page.locator('body')).toContainText('Quine-McCluskey');
});
test('halftone dot effect generator renders poster demo canvas and CMYK mode', async ({ page }) => {
  await open(page, '/halftone-dot-effect-generator');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('CMYK Rosette');
});
test('fps crosshair generator renders stage and CS2/Valorant exporters', async ({ page }) => {
  await open(page, '/fps-crosshair-generator');
  await expect(page.locator('body')).toContainText('CS2 Console Commands');
  await expect(page.locator('body')).toContainText('Valorant Profile Code');
});
test('hiit tabata interval timer renders ring timer and Tabata preset', async ({ page }) => {
  await open(page, '/hiit-tabata-interval-timer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Classic Tabata');
});
test('readability score checker renders Flesch gauge SVG and 6 formulas', async ({ page }) => {
  await open(page, '/readability-score-checker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Flesch');
});
test('csp header builder renders security evaluator and server config tabs', async ({ page }) => {
  await open(page, '/csp-header-builder');
  await expect(page.locator('body')).toContainText('Content-Security-Policy');
  await expect(page.locator('body')).toContainText('Cloudflare');
});
test('curl code converter renders 8 target language tabs and parsed request', async ({ page }) => {
  await open(page, '/curl-code-converter');
  await expect(page.locator('body')).toContainText('Python requests');
  await expect(page.locator('body')).toContainText('Axios');
});
test('aes gcm text encryptor renders binary envelope inspector and modes', async ({ page }) => {
  await open(page, '/aes-gcm-text-encryptor');
  await expect(page.locator('body')).toContainText('AES-256-GCM');
  await expect(page.locator('body')).toContainText('PBKDF2');
});
test('molarity dilution calculator renders beaker SVG and 28 reagents', async ({ page }) => {
  await open(page, '/molarity-dilution-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('NaCl');
});
test('css to tailwind converter maps declarations and renders coverage table', async ({ page }) => {
  await open(page, '/css-to-tailwind-converter');
  await expect(page.locator('body')).toContainText('bg-blue-700');
  await expect(page.locator('body')).toContainText('Tailwind');
});
test('graphql query formatter renders depth SVG and formatted query', async ({ page }) => {
  await open(page, '/graphql-query-formatter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Schema Explorer');
});
test('html meta tag generator renders SEO audit score and preview tabs', async ({ page }) => {
  await open(page, '/html-meta-tag-generator');
  await expect(page.locator('body')).toContainText('Open Graph');
  await expect(page.locator('body')).toContainText('Hreflang');
});
test('pdf slide notes interleaver renders sequence strip SVG and demo deck button', async ({ page }) => {
  await open(page, '/pdf-slide-notes-interleaver');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Interleave');
});

test('Polyrhythm visualizer & audio loop player renders polygon ring and step matrix', async ({ page }) => {
  await open(page, '/polyrhythm-visualizer-player');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Tap tempo');
});

test('CSS spinner & skeleton builder renders live preview and export tabs', async ({ page }) => {
  await open(page, '/css-spinner-skeleton-builder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Skeleton Screens (6)');
});

test('Sleep cycle calculator renders ideal sleep windows and cycle wave', async ({ page }) => {
  await open(page, '/sleep-cycle-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Ideal sleep windows');
});

test('Heart rate zones calculator renders Karvonen and Max HR charts', async ({ page }) => {
  await open(page, '/heart-rate-zones-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Karvonen (HRR)');
});

test('PX to REM/EM/VW converter switches to fluid clamp curve chart', async ({ page }) => {
  await open(page, '/px-rem-em-vw-converter');
  await page.getByRole('tab', { name: /Fluid clamp/i }).click();
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('clamp(');
});

test('Batch photo watermark adder renders preview canvas and presets', async ({ page }) => {
  await open(page, '/batch-photo-watermark-adder');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Diagonal Proof Tile');
});

test('Novel word goal pacer renders forecast chart and presets', async ({ page }) => {
  await open(page, '/novel-word-goal-pacer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('NaNoWriMo 50k');
});

test('Cover letter PDF exporter renders templates and keyword checker', async ({ page }) => {
  await open(page, '/cover-letter-pdf-exporter');
  await expect(page.locator('body')).toContainText('Modern Sans Minimal');
  await expect(page.locator('body')).toContainText('Download PDF');
});

test('TDEE calorie calculator renders macro charts and BMR formula comparison', async ({ page }) => {
  await open(page, '/tdee-calorie-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Mifflin-St Jeor');
});

test('Before/after image slider renders interactive demo canvas and modes', async ({ page }) => {
  await open(page, '/before-after-image-slider');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Diff heatmap');
});

test('BibTeX formatter cleans sample entries and renders breakdown chart', async ({ page }) => {
  await open(page, '/bibtex-formatter-cleaner');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Citation preview');
});

test('Twitch emote & badge resizer renders chat preview and platform packs', async ({ page }) => {
  await open(page, '/twitch-emote-badge-resizer');
  await expect(page.locator('body')).toContainText('Twitch Emote');
  await expect(page.locator('body')).toContainText('Live chat readability preview');
});

test('Code typing speed test renders sparkline chart and language filters', async ({ page }) => {
  await open(page, '/code-typing-speed-test');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('TS / JS');
});

test('OpenAPI / Swagger viewer renders endpoint explorer and methods chart', async ({ page }) => {
  await open(page, '/openapi-swagger-viewer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('TaskFlow API');
});

test('Bulk password generator renders entropy chart and presets', async ({ page }) => {
  await open(page, '/bulk-password-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Vault 24-char');
});

test('SAFE note cap table calculator renders ownership charts and waterfall', async ({ page }) => {
  await open(page, '/safe-note-cap-table-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Typical YC Seed');
});

test('Flooring, tile & grout calculator renders scaled layout SVG and shopping list', async ({ page }) => {
  await open(page, '/flooring-tile-grout-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Sanded grout');
});

test('YouTube thumbnail safe-zone checker renders live canvas and feed previews', async ({ page }) => {
  await open(page, '/youtube-thumbnail-safe-zone');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Spec & quality audit');
});

test('Freelance quote PDF maker renders templates and optional add-ons', async ({ page }) => {
  await open(page, '/freelance-quote-pdf-maker');
  await expect(page.locator('body')).toContainText('Studio Minimal');
  await expect(page.locator('body')).toContainText('Download PDF');
});

test('BMI & waist-to-height calculator renders spectrum gauge and risk matrix', async ({ page }) => {
  await open(page, '/bmi-waist-height-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('WHO Asian-Pacific');
});

test('Browser & phone mockup generator renders live demo canvas and frames', async ({ page }) => {
  await open(page, '/browser-phone-mockup-generator');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('macOS Browser (Light)');
});

test('Etsy fee & profit calculator renders revenue waterfall and break-even solver', async ({ page }) => {
  await open(page, '/etsy-fee-profit-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Reverse target price solver');
});

test('HTML entity encoder/decoder renders distribution chart and reference sheet', async ({ page }) => {
  await open(page, '/html-entity-encoder-decoder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Reference Sheet (248)');
});

test('Photo collage grid maker renders demo bento canvas and layouts', async ({ page }) => {
  await open(page, '/photo-collage-grid-maker');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Bento Editorial');
});

test('Images to PDF combiner renders demo plates and scaled preview SVG', async ({ page }) => {
  await open(page, '/images-to-pdf-combiner');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Export PDF');
});

test('Image to coloring page converter renders live canvas and algorithms', async ({ page }) => {
  await open(page, '/image-to-coloring-page');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Clean Coloring Book (XDoG)');
});

test('Pregnancy due date calculator renders trimester SVG and milestone timeline', async ({ page }) => {
  await open(page, '/pregnancy-due-date-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('15 key medical & milestone dates');
});

test('A/B test significance calculator renders distributions and sample planner', async ({ page }) => {
  await open(page, '/ab-test-significance-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Clear Winner Checkout');
});

test('Circle of fifths explorer renders interactive wheel and piano keyboard', async ({ page }) => {
  await open(page, '/circle-of-fifths-explorer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Pop Axis');
});

test('YouTube revenue estimator renders revenue stack and seasonality chart', async ({ page }) => {
  await open(page, '/youtube-revenue-estimator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Growing Tech Channel');
});

test('Modular type scale visualizer renders growth curve and export tabs', async ({ page }) => {
  await open(page, '/modular-type-scale-visualizer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Tailwind v4 @theme');
});

test('CSS gradient builder renders lightness curve and WCAG audit', async ({ page }) => {
  await open(page, '/css-gradient-builder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Aurora Veil');
});

test('JWT decoder inspector renders expiration timeline and claim table', async ({ page }) => {
  await open(page, '/jwt-decoder-inspector');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Valid HS256');
});

test('Static QR code generator renders live SVG matrix and payload tabs', async ({ page }) => {
  await open(page, '/qr-code-generator-svg-png');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('vCard Contact');
});

test('Tier list maker renders starter board and distribution chart', async ({ page }) => {
  await open(page, '/tier-list-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Web Dev Stack');
});

test('File checksum verifier renders digest strength chart and sample hashes', async ({ page }) => {
  await open(page, '/file-checksum-verifier');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
});

test('Venn diagram SVG maker renders interactive preview and presets', async ({ page }) => {
  await open(page, '/venn-diagram-svg-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Proportional Euler');
});

test('Meme generator renders live canvas and procedural templates', async ({ page }) => {
  await open(page, '/meme-generator');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Two-Panel Choice');
});

test('US Navy body fat calculator renders spectrum gauge and comparison table', async ({ page }) => {
  await open(page, '/navy-body-fat-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('4-method body fat comparison');
});

test('Bulk image flip & rotate renders demo cards and transform controls', async ({ page }) => {
  await open(page, '/bulk-image-flip-rotate');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Flip H (Mirror)');
});

test('Break-even point calculator renders crossover chart and presets', async ({ page }) => {
  await open(page, '/break-even-point-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Specialty Coffee Shop');
});

test('Subscription audit calculator renders category chart and leak simulator', async ({ page }) => {
  await open(page, '/subscription-audit-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Personal Everyday Stack');
});

test('Baking pan size converter renders comparison SVG and scaled recipe', async ({ page }) => {
  await open(page, '/baking-pan-size-converter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Quick substitution cheat sheet');
});

test('Bulk image resizer renders savings chart and preset controls', async ({ page }) => {
  await open(page, '/bulk-image-resizer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download all as .zip');
});

test('Image eyedropper color picker renders live canvas and palette chart', async ({ page }) => {
  await open(page, '/image-eyedropper-color-picker');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Sunset Cliffside');
});

test('Pet age calculator renders aging curve chart and presets', async ({ page }) => {
  await open(page, '/pet-age-human-years-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Golden Retriever');
});

test('Design token exporter renders breakdown chart and format tabs', async ({ page }) => {
  await open(page, '/design-token-exporter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('W3C DTCG JSON');
});

test('CSS stripe pattern maker renders tile geometry SVG and pattern presets', async ({ page }) => {
  await open(page, '/css-stripe-pattern-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('SVG Data URI');
});

test('Merge PDF offline renders assembly strip SVG and demo queue', async ({ page }) => {
  await open(page, '/merge-pdf-offline');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Merge & Download PDF');
});

test('Posterize PDF tiler renders blueprint SVG and sizing modes', async ({ page }) => {
  await open(page, '/posterize-pdf-tiler');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download Tiled PDF');
});

test('Blurred background vertical crop renders live canvas and safe-zone guides', async ({ page }) => {
  await open(page, '/blurred-background-vertical-crop');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('9:16 Reel / TikTok');
});

test('Custom bingo card generator renders interactive deck and caller', async ({ page }) => {
  await open(page, '/custom-bingo-card-generator');
  await expect(page.locator('body')).toContainText('Interactive card deck');
  await expect(page.locator('body')).toContainText('Download Printable PDF');
});

test('Sprite sheet slicer renders live animation canvas and export controls', async ({ page }) => {
  await open(page, '/sprite-sheet-slicer');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download ALL frames (.zip)');
});

test('Microphone decibel meter renders VU meter SVG and demo signal mode', async ({ page }) => {
  await open(page, '/microphone-decibel-meter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Demo signal preview');
});

test('Color harmony palette generator renders interactive wheel and harmony rules', async ({ page }) => {
  await open(page, '/color-harmony-palette-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Split-Complementary');
});

test('Daily water intake calculator renders hydration stack and bottle gauge', async ({ page }) => {
  await open(page, '/daily-water-intake-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Drinking fluid needed');
});

test('Student loan refinance calculator renders trajectory chart and comparison', async ({ page }) => {
  await open(page, '/student-loan-refinance-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Undergrad Federal Mix');
});

test('Ideal gas law calculator renders isotherm curves and gas solver', async ({ page }) => {
  await open(page, '/ideal-gas-law-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Van der Waals real gas');
});

test('Shift work schedule generator renders shift mix SVG and calendar grid', async ({ page }) => {
  await open(page, '/shift-work-schedule-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Full coverage');
});

test('Keyword permutation combiner renders scale chart and generated keywords', async ({ page }) => {
  await open(page, '/keyword-permutation-combiner');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('SaaS SEO Long-Tail');
});

test('Hearing frequency range test renders spectrum SVG and safety notice', async ({ page }) => {
  await open(page, '/hearing-frequency-range-test');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('NOT a medical audiogram');
});

test('Mouse polling rate checker renders time-series chart and demo traces', async ({ page }) => {
  await open(page, '/mouse-polling-rate-checker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Gaming 1000 Hz');
});

test('PDF booklet imposition maker renders sheet preview SVG and duplex banner', async ({ page }) => {
  await open(page, '/pdf-booklet-imposition-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download Imposed PDF');
});

test('Rich text to Markdown converter renders byte-anatomy SVG and samples', async ({ page }) => {
  await open(page, '/rich-text-to-markdown');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Google Docs Draft');
});

test('Chromatic instrument tuner renders needle gauge SVG and tuning presets', async ({ page }) => {
  await open(page, '/chromatic-instrument-tuner');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Reference tone & demo');
});

test('Amazon FBA profit calculator renders waterfall SVG and FBA vs FBM comparison', async ({ page }) => {
  await open(page, '/amazon-fba-profit-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Wireless Desk Lamp');
});

test('Unicode grapheme inspector renders showcase counts and security scan', async ({ page }) => {
  await open(page, '/unicode-grapheme-inspector');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Strip hidden characters');
});

test('DTMF phone tone generator renders frequency matrix SVG and keypad', async ({ page }) => {
  await open(page, '/dtmf-phone-tone-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Download .wav');
});

test('Blood alcohol BAC estimator renders clearance curve SVG and safety banner', async ({ page }) => {
  await open(page, '/blood-alcohol-bac-estimator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Safety-first disclaimer');
});

test('Bulk line prefix & suffix renders delta SVG and SQL preset', async ({ page }) => {
  await open(page, '/bulk-line-prefix-suffix');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText("SQL IN ('a', 'b')");
});

test('Cold email readability trimmer renders readiness gauge and jargon clinic', async ({ page }) => {
  await open(page, '/cold-email-readability-trimmer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Auto-Trim Jargon');
});

test('Acronym & backronym generator renders cadence chart and starter presets', async ({ page }) => {
  await open(page, '/acronym-backronym-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Backronym Builder');
});

test('Engineering unit converter suite renders magnitude chart and all-units matrix', async ({ page }) => {
  await open(page, '/engineering-unit-converter-suite');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('All-units instant matrix');
});

test('Quick sketch whiteboard pad renders demo flow SVG and drawing tools', async ({ page }) => {
  await open(page, '/quick-sketch-whiteboard-pad');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Hand-Drawn Rough');
});

test('Newsletter ROI & sponsor calculator renders pricing chart and rate card', async ({ page }) => {
  await open(page, '/newsletter-roi-sponsor-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Creator Rate Card');
});

test('Electricity kWh calculator renders cost breakdown chart and wattage library', async ({ page }) => {
  await open(page, '/electricity-appliance-kwh-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Typical 2BR Apartment');
});

test('Mouse double-click & scroll tester renders gap timeline and encoder pad', async ({ page }) => {
  await open(page, '/mouse-double-click-scroll-tester');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Bounce Fault Threshold');
});

test('Audio waveform image exporter renders live canvas and waveform styles', async ({ page }) => {
  await open(page, '/audio-waveform-image-exporter');
  await expect(page.locator('canvas:not([aria-hidden="true"])').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Radial Circular Ring');
});

test('Restaurant bill & tip splitter renders breakdown chart and itemized split', async ({ page }) => {
  await open(page, '/restaurant-bill-tip-splitter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Friday Group Dinner');
});

test('Alignment chart maker renders starter 3x3 grid and themes', async ({ page }) => {
  await open(page, '/alignment-chart-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Dark Parchment');
});

test('app-store-net-revenue-calculator smoke', async ({ page }) => {
  await open(page, '/app-store-net-revenue-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Side-by-side net payout comparison');
});

test('golden-ratio-layout-calculator smoke', async ({ page }) => {
  await open(page, '/golden-ratio-layout-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Golden Rectangle & Fibonacci Spiral');
});

test('focus-ring-button-state-tester smoke', async ({ page }) => {
  await open(page, '/focus-ring-button-state-tester');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('All 5 button states side-by-side');
});

test('college-gpa-calculator smoke', async ({ page }) => {
  await open(page, '/college-gpa-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Semester & Cumulative GPA Trend');
});

test('caffeine-half-life-calculator smoke', async ({ page }) => {
  await open(page, '/caffeine-half-life-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('48-hour caffeine decay curve');
});

test('image-stitcher-combiner smoke', async ({ page }) => {
  await open(page, '/image-stitcher-combiner');
  await expect(page.locator('canvas[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Load Sample Trio');
});

test('webp-batch-converter smoke', async ({ page }) => {
  await open(page, '/webp-batch-converter');
  await expect(page.locator('body')).toContainText('Generate Demo WebP Samples');
});

test('wifi-qr-card-maker smoke', async ({ page }) => {
  await open(page, '/wifi-qr-card-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Live Card Preview');
});

test('wifi-qr-card-maker applies component styles and spaces Vietnamese heading without CSP blocks', async ({
  page,
}) => {
  const cspViolations: string[] = [];
  await page.addInitScript(() => {
    window.addEventListener('securitypolicyviolation', (e) => {
      (window as unknown as { __cspViolations?: string[] }).__cspViolations ??= [];
      (window as unknown as { __cspViolations: string[] }).__cspViolations.push(
        `${e.violatedDirective}: ${e.blockedURI}`,
      );
    });
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /content security policy/i.test(msg.text())) {
      cspViolations.push(msg.text());
    }
  });
  await open(page, '/vi/wifi-qr-card-maker');
  await expect(page.locator('meta[http-equiv="content-security-policy" i]')).toHaveCount(0);
  await expect(page.locator('.wifi-templates')).toHaveCSS('display', 'grid');
  await expect(page.locator('.wifi-tpl-btn').first()).toHaveCSS('display', 'flex');
  await page.getByLabel('Tên quán / Phụ đề').fill('Cà Phê Mộc');
  const svg = page.locator('svg[role="img"]').first();
  await expect(svg).toContainText('CÀ PHÊ MỘC');
  await expect(svg).toContainText('Wi-Fi Miễn Phí');
  const gap = await svg.evaluate((el) => {
    const texts = Array.from(el.querySelectorAll('text'));
    const venue = texts.find((t) => t.textContent?.trim() === 'CÀ PHÊ MỘC');
    const heading = texts.find((t) => t.textContent?.trim() === 'Wi-Fi Miễn Phí');
    if (!venue || !heading) return 0;
    return Number(heading.getAttribute('y')) - Number(venue.getAttribute('y'));
  });
  expect(gap).toBeGreaterThanOrEqual(38);
  const events = await page.evaluate(
    () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
  );
  expect([...events, ...cspViolations]).toEqual([]);
});

test('uuid-ulid-bulk-generator smoke', async ({ page }) => {
  await open(page, '/uuid-ulid-bulk-generator');
  await expect(page.locator('body')).toContainText('Generator settings');
});

test('css-minifier-beautifier smoke', async ({ page }) => {
  await open(page, '/css-minifier-beautifier');
  await expect(page.locator('body')).toContainText('Stats & savings');
});

test('vo2-max-estimator smoke', async ({ page }) => {
  await open(page, '/vo2-max-estimator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Estimated Aerobic Fitness');
});

test('mulch-gravel-topsoil-calculator smoke', async ({ page }) => {
  await open(page, '/mulch-gravel-topsoil-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Site bed diagram & depth profile');
});

test('privacy-terms-template-generator smoke', async ({ page }) => {
  await open(page, '/privacy-terms-template-generator');
  await expect(page.locator('body')).toContainText('Template only — not legal advice');
});

test('net-worth-tracker smoke', async ({ page }) => {
  await open(page, '/net-worth-tracker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Net worth trajectory');
});

test('png-to-ico-favicon-generator smoke', async ({ page }) => {
  await open(page, '/png-to-ico-favicon-generator');
  await expect(page.locator('body')).toContainText('Multi-Size Live Preview');
});

test('pdf-page-splitter smoke', async ({ page }) => {
  await open(page, '/pdf-page-splitter');
  await expect(page.locator('body')).toContainText('Try 8-page demo PDF');
});

test('contractor-vs-w2-comparator smoke', async ({ page }) => {
  await open(page, '/contractor-vs-w2-comparator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Break-even 1099 rate');
});

test('ratio-proportion-solver smoke', async ({ page }) => {
  await open(page, '/ratio-proportion-solver');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Cross-multiplication proportion (A : B = C : D)');
});

test('multiplication-table-trainer smoke', async ({ page }) => {
  await open(page, '/multiplication-table-trainer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Visual Fact Inspector');
});

test('pet-calorie-kibble-calculator smoke', async ({ page }) => {
  await open(page, '/pet-calorie-kibble-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Daily feeding plan');
});

test('whitespace-line-cleaner smoke', async ({ page }) => {
  await open(page, '/whitespace-line-cleaner');
  await expect(page.locator('body')).toContainText('Clean Copied PDF Text');
});

test('rent-receipt-generator smoke', async ({ page }) => {
  await open(page, '/rent-receipt-generator');
  await expect(page.locator('body')).toContainText('RR-2026-05');
});

test('audio-volume-normalizer smoke', async ({ page }) => {
  await open(page, '/audio-volume-normalizer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Before vs After waveform');
});

test('viewport-breakpoint-previewer smoke', async ({ page }) => {
  await open(page, '/viewport-breakpoint-previewer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Interactive breakpoint ruler (0–1920px)');
});

test('pdf-margin-cropper smoke', async ({ page }) => {
  await open(page, '/pdf-margin-cropper');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Live page box visualizer');
});

test('event-countdown-timer smoke', async ({ page }) => {
  await open(page, '/event-countdown-timer');
  await expect(page.locator('body')).toContainText('New Year 2027');
});

test('ovulation-cycle-calendar smoke', async ({ page }) => {
  await open(page, '/ovulation-cycle-calendar');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('100% Private In-Memory Session');
});

test('contractor-timesheet-pdf-maker smoke', async ({ page }) => {
  await open(page, '/contractor-timesheet-pdf-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('$4,423.75');
});

test('vcard-qr-code-generator smoke', async ({ page }) => {
  await open(page, '/vcard-qr-code-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Maya Lin');
});

test('baby-growth-percentile-tracker smoke', async ({ page }) => {
  await open(page, '/baby-growth-percentile-tracker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('P58.5');
});

test('touch-digitizer-tester smoke', async ({ page }) => {
  await open(page, '/touch-digitizer-tester');
  await expect(page.locator('body')).toContainText('Dead-Zone Grid');
});

test('country-capital-geography-quiz smoke', async ({ page }) => {
  await open(page, '/country-capital-geography-quiz');
  await expect(page.locator('body')).toContainText('Country → Capital');
});

test('discord-sticker-icon-resizer smoke', async ({ page }) => {
  await open(page, '/discord-sticker-icon-resizer');
  await expect(page.locator('body')).toContainText('Discord asset preset');
});

test('clipboard-sticky-scratchpad smoke', async ({ page }) => {
  await open(page, '/clipboard-sticky-scratchpad');
  await expect(page.locator('body')).toContainText('In-Memory Only');
});

test('turkey-roast-time-calculator smoke', async ({ page }) => {
  await open(page, '/turkey-roast-time-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Backwards dinner countdown');
});

test('script-duration-calculator smoke', async ({ page }) => {
  await open(page, '/script-duration-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Time-budget target solver');
});

test('emoji-shortcode-unicode-lookup smoke', async ({ page }) => {
  await open(page, '/emoji-shortcode-unicode-lookup');
  await expect(page.locator('body')).toContainText('U+1F680');
});

test('audio-fade-editor smoke', async ({ page }) => {
  await open(page, '/audio-fade-editor');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Waveform & fade envelope overlay');
});

test('srt-to-vtt-converter smoke', async ({ page }) => {
  await open(page, '/srt-to-vtt-converter');
  await expect(page.locator('body')).toContainText('WEBVTT');
});

test('base64-to-image-decoder smoke', async ({ page }) => {
  await open(page, '/base64-to-image-decoder');
  await expect(page.locator('body')).toContainText('7716C6F7');
});

test('unit-economics-calculator smoke', async ({ page }) => {
  await open(page, '/unit-economics-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Per-unit Gross-to-CM3 waterfall');
});

test('pricing-tier-revenue-simulator smoke', async ({ page }) => {
  await open(page, '/pricing-tier-revenue-simulator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Pricing tier matrix');
});

test('moving-truck-box-estimator smoke', async ({ page }) => {
  await open(page, '/moving-truck-box-estimator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Truck & van load capacity visualizer');
});

test('pdf-page-deleter smoke', async ({ page }) => {
  await open(page, '/pdf-page-deleter');
  await expect(page.locator('body')).toContainText('Load 10-Page Demo PDF');
});

test('instagram-grid-splitter smoke', async ({ page }) => {
  await open(page, '/instagram-grid-splitter');
  await expect(page.locator('body')).toContainText('Instagram profile grid preview');
});

test('habit-streak-heatmap smoke', async ({ page }) => {
  await open(page, '/habit-streak-heatmap');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('52-week combined heatmap');
});

test('tabletop-initiative-tracker smoke', async ({ page }) => {
  await open(page, '/tabletop-initiative-tracker');
  await expect(page.locator('body')).toContainText('Aria Stormwind');
});

test('cashflow-runway-sheet smoke', async ({ page }) => {
  await open(page, '/cashflow-runway-sheet');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Cash balance & runway curve');
});

test('clothing-shoe-size-converter smoke', async ({ page }) => {
  await open(page, '/clothing-shoe-size-converter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('International equivalents');
});

test('coast-barista-fire-calculator smoke', async ({ page }) => {
  await open(page, '/coast-barista-fire-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Coast FIRE number today');
});

test('chrome-extension-icon-generator smoke', async ({ page }) => {
  await open(page, '/chrome-extension-icon-generator');
  await expect(page.locator('body')).toContainText('Live Chrome Browser Mockups');
});

test('touch-typing-speed-test smoke', async ({ page }) => {
  await open(page, '/touch-typing-speed-test');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('QWERTY Keyboard Error Heatmap');
});

test('image-target-kb-compressor smoke', async ({ page }) => {
  await open(page, '/image-target-kb-compressor');
  await expect(page.locator('body')).toContainText('Compression search log');
});

test('retirement-swr-simulator smoke', async ({ page }) => {
  await open(page, '/retirement-swr-simulator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('4-Rate Safe Withdrawal Comparison');
});

test('avif-to-jpg-png-converter smoke', async ({ page }) => {
  await open(page, '/avif-to-jpg-png-converter');
  await expect(page.locator('body')).toContainText('Generate Demo Sample Images');
});

test('printable-flashcard-sheet-maker smoke', async ({ page }) => {
  await open(page, '/printable-flashcard-sheet-maker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Spanish Travel Basics');
});

test('macro-split-calculator smoke', async ({ page }) => {
  await open(page, '/macro-split-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Daily calorie & macro targets');
});

test('hreflang-seo-tag-generator smoke', async ({ page }) => {
  await open(page, '/hreflang-seo-tag-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Reciprocal return-tag matrix');
});

test('saas-ltv-cac-calculator smoke', async ({ page }) => {
  await open(page, '/saas-ltv-cac-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('3–5× Healthy Target');
});

test('budget-50-30-20-allocator smoke', async ({ page }) => {
  await open(page, '/budget-50-30-20-allocator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Target vs actual by bucket');
});

test('coordinate-geometry-calculator smoke', async ({ page }) => {
  await open(page, '/coordinate-geometry-calculator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Interactive Cartesian plane');
});

test('reverse-audio-clip-generator smoke', async ({ page }) => {
  await open(page, '/reverse-audio-clip-generator');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Play Transformed');
});

test('line-shuffler-random-picker smoke', async ({ page }) => {
  await open(page, '/line-shuffler-random-picker');
  await expect(page.locator('body')).toContainText('Shuffle All Lines');
});

test('app-store-icon-pack-resizer smoke', async ({ page }) => {
  await open(page, '/app-store-icon-pack-resizer');
  await expect(page.locator('body')).toContainText('Download app-store-icon-pack.zip');
});

test('secret-santa-pair-generator smoke', async ({ page }) => {
  await open(page, '/secret-santa-pair-generator');
  await expect(page.locator('body')).toContainText('Draw & Encrypt Links');
});

test('social-post-text-formatter smoke', async ({ page }) => {
  await open(page, '/social-post-text-formatter');
  await expect(page.locator('body')).toContainText('LinkedIn feed preview');
});

test('youtube-banner-safe-area smoke', async ({ page }) => {
  await open(page, '/youtube-banner-safe-area');
  await expect(page.locator('body')).toContainText('Live 4-Device Mockup Strip');
});

test('font-pairing-previewer smoke', async ({ page }) => {
  await open(page, '/font-pairing-previewer');
  await expect(page.locator('body')).toContainText('Playfair Display + Inter');
});

test('audio-trimmer-cutter smoke', async ({ page }) => {
  await open(page, '/audio-trimmer-cutter');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Interactive source waveform');
});

test('audio-merger-joiner smoke', async ({ page }) => {
  await open(page, '/audio-merger-joiner');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Multi-track timeline');
});

test('audio-speed-pitch-changer smoke', async ({ page }) => {
  await open(page, '/audio-speed-pitch-changer');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Quick musical presets');
});

test('pdf-form-flattener smoke', async ({ page }) => {
  await open(page, '/pdf-form-flattener');
  await expect(page.locator('body')).toContainText('Load Demo Intake Form');
});

test('pdf-fill-and-sign smoke', async ({ page }) => {
  await open(page, '/pdf-fill-and-sign');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Signature Studio');
});

test('combine-bank-statements-pdf smoke', async ({ page }) => {
  await open(page, '/combine-bank-statements-pdf');
  await expect(page.locator('body')).toContainText('Load 3 sample statements');
});

test('pdf-bookmark-toc-editor smoke', async ({ page }) => {
  await open(page, '/pdf-bookmark-toc-editor');
  await expect(page.locator('body')).toContainText('Load 8-Page Demo Handbook');
});

test('html-to-print-pdf-converter smoke', async ({ page }) => {
  await open(page, '/html-to-print-pdf-converter');
  await expect(page.locator('body')).toContainText('Product Release Memo: Print Studio v2.4');
});

test('pdf-word-counter smoke', async ({ page }) => {
  await open(page, '/pdf-word-counter');
  await expect(page.locator('body')).toContainText('Load Sample 4-Page PDF');
});

test('bcrypt-argon2-hash-tester smoke', async ({ page }) => {
  await open(page, '/bcrypt-argon2-hash-tester');
  await expect(page.locator('body')).toContainText('Generate Hash');
});

test('webcam-resolution-fps-checker smoke', async ({ page }) => {
  await open(page, '/webcam-resolution-fps-checker');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Live RGB + Luma histogram');
});

test('voice-memo-recorder smoke', async ({ page }) => {
  await open(page, '/voice-memo-recorder');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Auto-Trim Silence');
});

test('pdf-text-extractor smoke', async ({ page }) => {
  await open(page, '/pdf-text-extractor');
  await expect(page.locator('body')).toContainText('Source PDF');
});

test('heic-to-jpg-png-converter smoke', async ({ page }) => {
  await open(page, '/heic-to-jpg-png-converter');
  await expect(page.locator('body')).toContainText('Generate Demo Sample Images');
});

test('video-mute-audio-remover smoke', async ({ page }) => {
  await open(page, '/video-mute-audio-remover');
  await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  await expect(page.locator('body')).toContainText('Container & Track Inspector');
});

test('video-frame-extractor smoke', async ({ page }) => {
  await open(page, '/video-frame-extractor');
  await expect(page.locator('body')).toContainText('Capture Current Frame');
});

test('screen-webcam-recorder smoke', async ({ page }) => {
  await open(page, '/screen-webcam-recorder');
  await expect(page.locator('body')).toContainText('Screen + Webcam PiP');
});

test('speech-to-text-dictation-pad smoke', async ({ page }) => {
  await open(page, '/speech-to-text-dictation-pad');
  await expect(page.locator('body')).toContainText('Dictation Setup');
});

test('latex-equation-previewer smoke', async ({ page }) => {
  await open(page, '/latex-equation-previewer');
  await expect(page.locator('body')).toContainText('Formula library');
});

test('qr-barcode-scanner smoke', async ({ page }) => {
  await open(page, '/qr-barcode-scanner');
  await expect(page.locator('body')).toContainText('Forensic Payload Inspector');
});

test('mermaid-diagram-editor smoke', async ({ page }) => {
  await open(page, '/mermaid-diagram-editor');
  await expect(page.locator('body')).toContainText('Live vector preview');
});

test('plantuml-dot-renderer smoke', async ({ page }) => {
  await open(page, '/plantuml-dot-renderer');
  await expect(page.locator('body')).toContainText('Live Diagnostics');
});

test('glassmorphism-card-studio smoke', async ({ page }) => {
  await open(page, '/glassmorphism-card-studio');
  await expect(page.locator('body')).toContainText('Interactive glass stage');
});

test('sqlite-database-browser smoke', async ({ page }) => {
  await open(page, '/sqlite-database-browser');
  await expect(page.locator('body')).toContainText('Load Sample Database');
});

test('parquet-arrow-viewer smoke', async ({ page }) => {
  await open(page, '/parquet-arrow-viewer');
  await expect(page.locator('body')).toContainText('Row Groups & Compression');
});

test('pdf-color-inverter smoke', async ({ page }) => {
  await open(page, '/pdf-color-inverter');
  await expect(page.locator('body')).toContainText('Load Sample 3-Page PDF');
});

test('pdf-grayscale-converter smoke', async ({ page }) => {
  await open(page, '/pdf-grayscale-converter');
  await expect(page.locator('body')).toContainText('Load Sample Color PDF');
});

test('pdf-visual-diff-checker smoke', async ({ page }) => {
  await open(page, '/pdf-visual-diff-checker');
  await expect(page.locator('body')).toContainText('Load Sample PDF Pair');
});

test('pdf-target-size-compressor smoke', async ({ page }) => {
  await open(page, '/pdf-target-size-compressor');
  await expect(page.locator('body')).toContainText('Load Sample 4-Page PDF');
});

test('pdf-to-jpg-converter smoke', async ({ page }) => {
  await open(page, '/pdf-to-jpg-converter');
  await expect(page.locator('body')).toContainText('Load Sample 4-Page PDF');
});

test('pdf-to-transparent-png smoke', async ({ page }) => {
  await open(page, '/pdf-to-transparent-png');
  await expect(page.locator('body')).toContainText('Load Sample Stamp & Logo PDF');
});

test('pdf-text-redactor smoke', async ({ page }) => {
  await open(page, '/pdf-text-redactor');
  await expect(page.locator('body')).toContainText('Load Sample Confidential PDF');
});

test('pdf-embedded-image-extractor smoke', async ({ page }) => {
  await open(page, '/pdf-embedded-image-extractor');
  await expect(page.locator('body')).toContainText('Load Sample PDF with Images');
});

test('pdf-receipt-splitter smoke', async ({ page }) => {
  await open(page, '/pdf-receipt-splitter');
  await expect(page.locator('body')).toContainText('Load sample receipt scan PDF');
});

test('pdf-password-remover smoke', async ({ page }) => {
  await open(page, '/pdf-password-remover');
  await expect(page.locator('body')).toContainText('Load Sample Encrypted PDF');
});

test('pdf-password-protector smoke', async ({ page }) => {
  await open(page, '/pdf-password-protector');
  await expect(page.locator('body')).toContainText('Load Sample 2-Page PDF');
});

test('audio-format-converter smoke', async ({ page }) => {
  await open(page, '/audio-format-converter');
  await expect(page.locator('body')).toContainText('Load Sample Stereo WAV');
});

test('video-audio-extractor smoke', async ({ page }) => {
  await open(page, '/video-audio-extractor');
  await expect(page.locator('body')).toContainText('Extract & Export Audio');
});

test('mp4-to-gif-converter smoke', async ({ page }) => {
  await open(page, '/mp4-to-gif-converter');
  await expect(page.locator('body')).toContainText('Load Demo Animated Clip');
});

test('gif-to-mp4-converter smoke', async ({ page }) => {
  await open(page, '/gif-to-mp4-converter');
  await expect(page.locator('body')).toContainText('Load Demo Animated GIF');
});

test('gif-frame-speed-editor smoke', async ({ page }) => {
  await open(page, '/gif-frame-speed-editor');
  await expect(page.locator('body')).toContainText('Load Demo GIF');
});

test('video-trimmer-cutter smoke', async ({ page }) => {
  await open(page, '/video-trimmer-cutter');
  await expect(page.locator('body')).toContainText('Generate 8s Demo Video');
});

test('discord-video-compressor smoke', async ({ page }) => {
  await open(page, '/discord-video-compressor');
  await expect(page.locator('body')).toContainText('Load 6s Demo Clip');
});

test('vertical-video-cropper smoke', async ({ page }) => {
  await open(page, '/vertical-video-cropper');
  await expect(page.locator('body')).toContainText('Load demo 16:9 video');
});
for (const width of [320, 375, 768, 1440])
  test('layout and hydration ' + width + 'px, both languages', async ({ page, request }) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('request', (r) => {
      if (!/^(http:\/\/127\.0\.0\.1:8787\/webapps|blob:|data:)/.test(r.url()) || r.method() !== 'GET')
        errors.push(r.url());
    });
    await page.setViewportSize({ width, height: 900 });
    const entries = await (await request.get(root + '/catalog-en.json')).json();
    for (const lang of ['', '/vi']) {
      for (const path of ['', ...entries.slice(0, 8).map((t: { slug: string }) => '/' + t.slug)]) {
        await open(page, lang + path);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        expect(overflow, lang + path + ' overflows').toBe(false);
      }
    }
    expect(errors).toEqual([]);
  });

test('Vietnamese SRT review follows the current file and offset offline', async ({ page, context }) => {
  await open(page, '/vi/subtitle-shifter');
  await context.setOffline(true);
  const dir = 'tests/fixtures/subtitles/';
  const upload = page.locator('input[type=file]');
  await upload.setInputFiles(dir + 'before.srt');
  const approve = page.getByRole('checkbox');
  const save = page.getByRole('button', { name: /\.srt/i });
  const offset = page.getByRole('spinbutton');
  await expect(page.locator('.meta')).toContainText('Dòng bị bỏ: 1 · Dòng bị rút ngắn: 1');
  await expect(page.locator('pre').first()).toContainText('#12');
  await approve.check();
  await offset.fill('-800');
  await expect(approve).not.toBeChecked();
  await offset.fill('-750');
  await approve.check();
  await upload.setInputFiles(dir + 'before.srt');
  await expect(approve).not.toBeChecked();
  await expect(save).toBeDisabled();
  await approve.check();
  const file = await download(page, /\.srt/i);
  expect(file.toString().replaceAll('\r\n', '\n')).toBe(
    (await readFile(dir + 'expected.srt', 'utf8')).replaceAll('\r\n', '\n'),
  );
  await offset.fill('-8000');
  await expect(page.getByRole('alert')).toContainText('Không còn');
  await expect(save).toBeDisabled();
});
test('Italian pace planner exports a semicolon CSV with decimal commas', async ({ page }) => {
  await open(page, '/it/running-pace');
  await page.getByLabel('Distanza (km)').fill('5.5');
  await expect(page.locator('tbody tr')).toHaveCount(6);
  await expect(page.locator('tbody tr').last()).toContainText('5,5');
  const file = await download(page, /Scarica .csv/);
  const lines = file.toString().replace(/^\uFEFF/, '').split('\r\n');
  expect(lines[0]).toBe('km;Passaggio;Tempo totale');
  expect(lines.at(-1)).toMatch(/^5,5;\d\d:\d\d;50:00$/);
});
test('Italian coffee recipe prints half-step ratios with a decimal comma', async ({ page }) => {
  await open(page, '/it/pour-over-coffee');
  await page.getByLabel('Acqua per grammo (g)').focus();
  await page.keyboard.press('ArrowRight');
  // With four locales the header shows a language dialog first, so match the recipe heading by its ratio.
  await expect(page.locator('h2', { hasText: '1∶16,5' })).toBeVisible();
});
