import { expect, test } from '@playwright/test';
import { expectAccessible } from './guide-helpers';

test('a visitor changes the made-up route and takes it back, with no account', async ({ page }) => {
  await page.goto('/example');
  const steps = page.locator('main ol h3');
  await expect(steps.first()).toHaveText('Get a state ID');

  await page.getByRole('link', { name: 'They did this: Get a state ID' }).click();
  await expect(steps.first()).toHaveText('Finish the job paperwork at Harbor Light');

  await page.getByRole('link', { name: 'Their ride to work falls through' }).click();
  await expect(page.getByRole('heading', { name: 'Their ride to work fell through' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'What changed' })).toBeFocused();
  await expect(page.getByText('Waiting on: Find another ride to work')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Undo' }).click();
  await expect(steps.first()).toHaveText('Finish the job paperwork at Harbor Light');
  await page.getByRole('link', { name: 'Start over' }).click();
  await expect(steps).toHaveCount(5);
  await expect(page).toHaveURL(/\/example$/);
});
