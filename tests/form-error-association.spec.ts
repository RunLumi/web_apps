import { test, expect, type Page } from '@playwright/test';

const root = '/webapps';
async function open(page: Page, path: string) {
  const result = await page.goto(root + path);
  expect(result?.status()).toBe(200);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

test('json-to-csv ties its parse error to the JSON box and clears the link when the JSON is valid', async ({
  page,
}) => {
  await open(page, '/json-to-csv');
  const json = page.getByRole('textbox', { name: 'JSON' });
  await json.fill('{"id":');
  await expect(json).toHaveAttribute('aria-invalid', 'true');
  await expect(json).toHaveAccessibleDescription('Invalid JSON. Check quotes, commas and brackets.');

  await json.fill('[{"id": 1}]');
  await expect(json).toHaveAttribute('aria-invalid', 'false');
  await expect(json).not.toHaveAttribute('aria-describedby');
});

test('pour-over-coffee ties the dose range error to the grams field', async ({ page }) => {
  await open(page, '/pour-over-coffee');
  const dose = page.getByRole('spinbutton', { name: 'Ground coffee (g)' });
  await dose.fill('101');
  await expect(dose).toHaveAttribute('aria-invalid', 'true');
  await expect(dose).toHaveAccessibleDescription('Enter 5 to 100 grams.');

  await dose.fill('100');
  await expect(dose).toHaveAttribute('aria-invalid', 'false');
  await expect(dose).not.toHaveAttribute('aria-describedby');
});

test('team-generator ties its team-count error to the field and moves focus to the new teams', async ({
  page,
}) => {
  await open(page, '/team-generator');
  await page.getByRole('textbox', { name: 'One name per line' }).fill('Ana\nBen\nCam');
  const teams = page.getByRole('spinbutton', { name: 'Number of teams' });
  await teams.fill('4');
  await expect(teams).toHaveAttribute('aria-invalid', 'true');
  await expect(teams).toHaveAccessibleDescription(
    'Use 2–1,000 people and 2–50 teams. Each team needs at least one person.',
  );

  await teams.fill('2');
  await expect(teams).toHaveAttribute('aria-invalid', 'false');
  await page.getByRole('button', { name: 'Generate teams' }).click();
  await expect(page.getByRole('heading', { name: 'Teams', exact: true })).toBeFocused();
  // Three names in two teams: the first team always has two members.
  await expect(page.getByRole('heading', { name: 'Team 1 (2)' })).toBeVisible();
});
