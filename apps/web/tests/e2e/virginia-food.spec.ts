import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, emailedLink, expectAccessible, removeEmailed, stepNames } from './guide-helpers';

const group = (page: Page, name: string) => page.getByRole('group', { name });

/** Staying with family, with little money and a prison form. */
async function answerCaseOne(page: Page) {
  await group(page, 'Are you a U.S. citizen?').getByLabel('Yes').check();
  await page.getByLabel('On my own, or with someone').check();
  await page.getByLabel(/^Less than \$150 coming in/).check();
  await page.getByLabel('Prison release form').check();
  await page.getByLabel('Yes, all nine digits').check();
  await page.getByRole('button', { name: 'Show my route' }).click();
}

const FULL = [
  '1. Apply for SNAP today',
  '2. Ask for Medicaid',
  '3. Do your interview',
  '4. Send the papers they ask for',
  '5. Plan for the three-month limit',
];

test.afterAll(removeEmailed);

test('a signed-out visitor goes from the home page to a food route', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Get food in Virginia' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/virginia-food`);
  await expect(page.getByText('For adults in Virginia', { exact: false })).toBeVisible();

  await answerCaseOne(page);
  await expect(page.getByRole('heading', { name: 'Your route to food' })).toBeFocused();
  await expect(stepNames(page)).toHaveText(FULL);
  await expect(page.getByText('Before you do this')).toBeVisible();
  await expect(page.getByRole('link', { name: '866-534-5243' }).first()).toHaveAttribute(
    'href',
    'tel:+18665345243'
  );
  await expect(page).toHaveURL(`${ORIGIN}/virginia-food`);

  // One step is open. The rest open with a tap, and all of them for paper.
  const steps = page.locator('.guide-step > details');
  await expect(page.locator('.guide-step > details[open]')).toHaveCount(1);
  await steps.nth(2).locator('summary').first().click();
  await expect(page.locator('.guide-step > details[open]')).toHaveCount(2);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('.guide-step > details[open]')).toHaveCount(5);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.guide-step > details[open]')).toHaveCount(2);

  // An answer changed above the route says the route is now behind.
  const behind = page.getByText('You changed an answer.');
  await expect(behind).toHaveCount(0);
  await page.getByLabel('Neither of these').check();
  await expect(behind).toBeVisible();
  await page.getByRole('button', { name: 'Show my route' }).click();
  await expect(behind).toHaveCount(0);
});

test('the form asks only what the answers so far call for', async ({ page }) => {
  await page.goto('/virginia-food');
  const staying = group(page, 'Where are you staying?');
  const treatment = group(page, 'Is it a drug or alcohol treatment program?');
  const money = group(page, 'Which is true this month?');
  await expect(staying).toBeHidden();
  await group(page, 'Are you a U.S. citizen?').getByLabel('Yes').check();
  await expect(staying).toBeVisible();
  await expect(money).toBeHidden();

  await page.getByLabel(/^A program or house/).check();
  await expect(treatment).toBeVisible();
  await expect(money).toBeHidden();
  await treatment.getByLabel('Yes').check();
  await expect(money).toBeVisible();

  await page.getByLabel('Still in prison or jail').check();
  await expect(treatment).toBeHidden();
  await expect(money).toBeHidden();
  await page.getByRole('button', { name: 'Show my route' }).click();
  await expect(stepNames(page)).toHaveText(['1. Ask staff to help you apply for Medicaid']);
});

test('someone who is not a citizen, or not sure, is sent to free legal help', async ({ page }) => {
  await page.goto('/virginia-food');
  await page.getByLabel('No, or not sure').check();
  await page.getByRole('button', { name: 'Show my route' }).click();
  await expect(page.locator('#guide-result')).toBeFocused();
  await expect(stepNames(page)).toHaveCount(0);
  await expect(page.locator('a[href="tel:+18665345243"]')).toBeVisible();
});

test('a missing answer is named and focused', async ({ page }) => {
  await page.goto('/virginia-food');
  const show = page.getByRole('button', { name: 'Show my route' });
  await expect(show).toBeHidden();
  await group(page, 'Are you a U.S. citizen?').getByLabel('Yes').check();
  await page.getByLabel('On my own, or with someone').check();
  await show.click();
  await expect(page.locator('#money-error')).toBeVisible();
  await expect(page.locator('[name="money"]').first()).toBeFocused();

  await page.getByLabel(/^Less than \$150 coming in/).check();
  await expect(page.locator('#money-error')).toHaveCount(0);
});

test('“None of these” and a paper cannot both be chosen', async ({ page }) => {
  await page.goto('/virginia-food');
  await group(page, 'Are you a U.S. citizen?').getByLabel('Yes').check();
  await page.getByLabel('On my own, or with someone').check();
  const form = page.getByLabel('Prison release form');
  const none = page.getByLabel('None of these');
  await form.check();
  await none.check();
  await expect(form).not.toBeChecked();
  await form.check();
  await expect(none).not.toBeChecked();
});

test('a failed sign-in link still leads back to saving the route', async ({ page, context }) => {
  await context.addCookies([
    { name: 'pf-return', value: '/virginia-food/save', url: `${ORIGIN}/signin`, httpOnly: true },
  ]);
  await page.goto('/signin?error=Verification');
  await expect(page.getByText('save your food route')).toBeVisible();
});

test('the food guide works with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari tabs past checkboxes unless a system setting is on.');
  await page.goto('/virginia-food');
  const choose = async (name: string) => {
    for (let presses = 0; presses < 40; presses += 1) {
      if (await page.locator(`[name="${name}"]:focus`).count()) {
        await page.keyboard.press('Space');
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw new Error(`Tab never reached ${name}`);
  };
  for (const name of ['citizen', 'staying', 'money', 'identity', 'ssn']) await choose(name);
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide-result')).toBeFocused();
  await expect(stepNames(page)).toHaveText(FULL);
});

test('mobile acceptance: the food guide fits a phone and is accessible', async ({ page }) => {
  await page.goto('/virginia-food');
  await expectAccessible(page);
  await answerCaseOne(page);
  await expect(stepNames(page)).toHaveCount(5);
  await expectAccessible(page);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ).toBeLessThanOrEqual(0);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the food guide still gives a route', async ({ page }) => {
    await page.goto('/virginia-food');
    await answerCaseOne(page);
    await expect(stepNames(page)).toHaveText(FULL);
    await expect(page.getByRole('button', { name: 'Save my route' })).toBeHidden();
  });
});

test('a food route is kept through sign-in and saved only on request', async ({ page }) => {
  const email = `food-${crypto.randomUUID()}@example.invalid`;
  await page.goto('/virginia-food');
  await answerCaseOne(page);
  await page.getByRole('button', { name: 'Save my route' }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fvirginia-food%2Fsave$/);

  await page.goto(await emailedLink(email, '/virginia-food/save'));
  await page.getByRole('button', { name: 'Continue to Pathfinder' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/virginia-food/save`);
  await expect(stepNames(page)).toHaveText(FULL);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Save this route' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(page.getByRole('heading', { name: 'Apply for SNAP today' })).toBeVisible();
  await expect(page.getByText('Before you do this')).toBeVisible();
});
