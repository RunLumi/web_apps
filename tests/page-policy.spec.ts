import { test, expect, type Page } from '@playwright/test';

// landing-analytics.js only runs on runlumi.app, so these tests serve the local build under that
// name, with its real response headers. Google is stubbed: no visit is ever reported.
const site = 'https://runlumi.app';
const tagHost = 'https://www.googletagmanager.com';
const hitUrls = [
  'https://www.google-analytics.com/g/collect',
  'https://region1.google-analytics.com/g/collect',
  'https://analytics.google.com/g/collect',
  'https://region1.analytics.google.com/g/collect',
];

type Violation = { directive: string; blocked: string };
type PolicyWindow = Window & { violations: Violation[]; tagRan?: boolean; hits?: string[] };

async function serveAsLiveSite(page: Page, baseURL: string) {
  await page.addInitScript(() => {
    const w = window as unknown as PolicyWindow;
    w.violations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      w.violations.push({ directive: e.effectiveDirective, blocked: e.blockedURI }),
    );
  });
  await page.route(`${site}/**`, async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(site, baseURL) });
    await route.fulfill({ response });
  });
  await page.route(`${tagHost}/**`, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.tagRan = true;
        Promise.all(${JSON.stringify(hitUrls)}.flatMap((url) => [
          fetch(url, { method: 'POST', mode: 'no-cors' }).then(() => 'fetch ' + url, () => 'refused ' + url),
          new Promise((done) => {
            const image = new Image();
            image.onload = () => done('image ' + url);
            image.onerror = () => done('refused ' + url);
            image.src = url;
          }),
        ])).then((hits) => { window.hits = hits; });`,
    }),
  );
  for (const url of hitUrls) {
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
      }),
    );
  }
}

for (const path of [
  '',
  '/vi',
  '/category/images',
  '/vi/wifi-qr-card-maker',
  '/vi/batch-photo-watermark-adder',
  '/vi/image-target-kb-compressor',
  '/ar',
]) {
  test(`page policy allows analytics and the page's own styles on ${path || '/'}`, async ({
    page,
    baseURL,
  }) => {
    await serveAsLiveSite(page, baseURL!);
    const response = await page.goto(`${site}/webapps${path}`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()['content-security-policy']).toContain('script-src');
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);

    await page.waitForFunction(() => {
      const w = window as unknown as PolicyWindow;
      return w.hits || w.violations.length > 0;
    });
    const result = await page.evaluate(() => {
      const w = window as unknown as PolicyWindow;
      return {
        tagRan: w.tagRan,
        hits: w.hits,
        violations: w.violations,
        // The browser gives a refused <style> no sheet.
        refusedStyles: [...document.querySelectorAll('style')].filter((s) => !s.sheet).length,
      };
    });
    expect(result.violations).toEqual([]);
    expect(result.tagRan).toBe(true);
    expect(result.hits).toEqual(hitUrls.flatMap((url) => [`fetch ${url}`, `image ${url}`]));
    expect(result.refusedStyles).toBe(0);
  });
}
