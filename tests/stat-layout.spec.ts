import { test, expect } from '@playwright/test';

const root = '/webapps';

// A .stat block that wraps a label and a value must stack them; one that holds a single
// number keeps the large display size.
const labelled = [
  'word-counter',
  'de/word-counter',
  'vi/word-counter',
  'image-target-kb-compressor',
  'vi/image-target-kb-compressor',
];
for (const width of [320, 1280]) {
  for (const path of labelled) {
    test(`${path} stacks stat labels and values at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${root}/${path}`);
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
      const blocks = page.locator('div.stat:has(> strong)');
      // The compressor shows its figures only after it has processed the sample image.
      await expect(blocks.first()).toBeVisible({ timeout: 30000 });
      const faults = await blocks.evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const parts = Array.from(node.children);
          const value = node.querySelector(':scope > strong')!;
          const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
          const stacked = parts.every(
            (part, i) =>
              i === 0 ||
              part.getBoundingClientRect().top >= parts[i - 1].getBoundingClientRect().bottom - 0.5,
          );
          const valueLeads = parts.every((part) => part === value || size(part) < size(value));
          const fits = node.scrollWidth <= node.clientWidth + 1;
          return stacked && valueLeads && fits ? [] : [node.textContent];
        }),
      );
      expect(faults).toEqual([]);
    });
  }
}

test('a stat holding one number keeps its large size', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${root}/focus-timer`);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await expect(page.locator('.dial .stat')).toHaveCSS('font-size', '57.6px');
});
