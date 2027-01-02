import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFileSync, readdirSync } from 'node:fs';

const published = readdirSync('src/apps').filter((slug) => {
  try {
    return /published:\s*true/.test(readFileSync(`src/apps/${slug}/meta.ts`, 'utf8'));
  } catch {
    return false;
  }
});

async function open(page: Page, path: string) {
  const result = await page.goto(`/webapps/${path}`);
  expect(result?.status(), path).toBe(200);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

const PAGES_PER_TEST = 16;
const TABS = 4;
for (let start = 0; start < published.length; start += PAGES_PER_TEST) {
  const slugs = published.slice(start, start + PAGES_PER_TEST);
  test(`no blocked styles from ${slugs[0]} to ${slugs.at(-1)}`, async ({ context }) => {
    const blocked: string[] = [];
    await Promise.all(
      Array.from({ length: TABS }, async (_, tab) => {
        const page = await context.newPage();
        let current = '';
        page.on('console', (message) => {
          const text = message.text();
          if (/Content Security Policy/i.test(text) && /style-src/.test(text)) {
            blocked.push(`${current}: ${text}`);
          }
        });
        for (const slug of slugs.filter((_slug, index) => index % TABS === tab)) {
          current = slug;
          await open(page, slug);
        }
      }),
    );
    expect(blocked).toEqual([]);
  });
}

// Tools whose own styles were blocked until they moved to App.css.
const styled = published.filter((slug) =>
  readFileSync(`src/apps/${slug}/App.tsx`, 'utf8').includes("'./App.css?url&no-inline'"),
);
test('finds the tools to check', () => {
  expect(published.length).toBeGreaterThan(400);
  expect(styled.length).toBeGreaterThanOrEqual(22);
});
for (const slug of styled) {
  test(`${slug} applies its styles without sideways scrolling`, async ({ page }) => {
    for (const path of [slug, `vi/${slug}`]) {
      await page.setViewportSize({ width: 1440, height: 800 });
      await open(page, path);
      const linked = await page
        .locator('.workbench link[rel=stylesheet]')
        .evaluate((link: HTMLLinkElement) => link.sheet?.cssRules.length ?? 0);
      expect(linked).toBeGreaterThan(0);
      for (const width of [320, 375, 768, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          )
          .toBeLessThanOrEqual(0);
      }
    }
  });
}

test('tool styles win over the shared form control styles', async ({ page }) => {
  await open(page, 'markdown-live-split-editor');
  const editor = await page.locator('.mlse-editor-area').boundingBox();
  expect(editor?.height).toBeGreaterThanOrEqual(420);
  await page.locator('.mlse-editor-area').focus();
  await expect(page.locator('.mlse-editor-area')).not.toHaveCSS('outline-style', 'none');
  await open(page, 'vcard-qr-code-generator');
  const picker = await page.locator('.vc-color-picker').boundingBox();
  expect(picker?.width).toBe(40);
});

const LETTER = [612, 792];
const A4 = [595, 842];
const prints: [slug: string, sheets: number, size: number[]][] = [
  ['wifi-qr-card-maker', 1, LETTER],
  ['contractor-timesheet-pdf-maker', 1, LETTER],
  ['rent-receipt-generator', 1, LETTER],
  ['multiplication-table-trainer', 1, LETTER],
  ['html-to-print-pdf-converter', 1, A4],
  // The sample quote runs onto a second sheet; nothing repeats or is cut off.
  ['freelance-quote-pdf-maker', 2, LETTER],
  // Two sheets of cards, front and back.
  ['printable-flashcard-sheet-maker', 4, LETTER],
];
const adoptedPageSizes: Record<string, RegExp> = {
  'html-to-print-pdf-converter': /size:\s*a4\b/i,
  'printable-flashcard-sheet-maker': /size:\s*215\.9mm\s+279\.4mm/i,
};
async function waitForPageRule(page: Page, pattern: RegExp) {
  await expect
    .poll(() =>
      page.evaluate((src) => {
        const re = new RegExp(src, 'i');
        return document.adoptedStyleSheets.some((sheet) =>
          Array.from(sheet.cssRules).some((rule) => re.test(rule.cssText)),
        );
      }, pattern.source),
    )
    .toBe(true);
}
async function print(page: Page) {
  const pdf = await PDFDocument.load(await page.pdf({ preferCSSPageSize: true }));
  const { width, height } = pdf.getPage(0).getSize();
  return { sheets: pdf.getPageCount(), size: [Math.round(width), Math.round(height)] };
}
for (const [slug, sheets, size] of prints) {
  test(`${slug} prints ${sheets} sheet(s) of the chosen size`, async ({ page }) => {
    await open(page, slug);
    if (adoptedPageSizes[slug]) await waitForPageRule(page, adoptedPageSizes[slug]);
    expect(await print(page)).toEqual({ sheets, size });
    // A blank sheet would pass the count above.
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('[data-print-area]')).toBeVisible();
    await expect(page.locator('h1')).toBeHidden();
  });
}

test('flashcards print on the paper chosen in the form', async ({ page }) => {
  await open(page, 'printable-flashcard-sheet-maker');
  await page.getByLabel('Paper Size').selectOption('a4');
  await page.getByLabel('Orientation').selectOption('landscape');
  await waitForPageRule(page, /size:\s*297mm\s+210mm/i);
  expect((await print(page)).size).toEqual([842, 595]);
});

for (const slug of [
  'college-gpa-calculator',
  'turkey-roast-time-calculator',
  'shift-work-schedule-generator',
]) {
  test(`${slug} prints the result without the site around it`, async ({ page }) => {
    await open(page, slug);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('h1')).toBeHidden();
    await expect(page.locator('.notes')).toBeHidden();
    await expect(page.locator('[data-print-area]')).toBeVisible();
  });
}
