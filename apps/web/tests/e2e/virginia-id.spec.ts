import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@pathfinder/core';
import { virginiaToday } from '../../src/lib/guide/answers';
import { ORIGIN, emailedLink, expectAccessible, removeEmailed, stepNames } from './guide-helpers';

/** Born in Virginia, with a four-week-old prison form and a shelter agreement. */
async function answerCaseOne(page: Page) {
  const issued = addDays(virginiaToday(), -28);
  await page.getByLabel('Prison release form').check();
  await page.getByLabel('Date printed on the form').fill(issued);
  await page.getByLabel('Virginia', { exact: true }).check();
  await page.getByLabel('Yes, all nine digits').check();
  await page
    .getByRole('group', { name: /What can show where you live/ })
    .getByLabel('Approved homeless shelter agreement')
    .check();
  await page.getByRole('button', { name: 'Show my route' }).click();
}

test.afterAll(removeEmailed);

test('a signed-out visitor goes from the home page to an ordered route', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('See what to do first');
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Get your ID' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/virginia-id`);

  await answerCaseOne(page);
  await expect(page.getByRole('heading', { name: 'Your route to a Virginia ID' })).toBeFocused();
  await expect(stepNames(page)).toHaveText([
    '1. Get your birth certificate',
    '2. Apply for your state ID',
  ]);
  await expect(page.locator('.guide-step time')).toHaveCount(1);
  // Nothing a person answered may reach the address bar, where history keeps it.
  await expect(page).toHaveURL(`${ORIGIN}/virginia-id`);
});

test('an answer that is missing is named and focused', async ({ page }) => {
  await page.goto('/virginia-id');
  await page.getByRole('button', { name: 'Show my route' }).click();
  await expect(page.locator('#papers-error')).toBeVisible();
  await expect(page.locator('[name="papers"]').first()).toBeFocused();
});

test('a refused paper leads to another way or to a phone number', async ({ page }) => {
  await page.goto('/virginia-id');
  await answerCaseOne(page);
  await page.getByText('They turned me away').click();
  await page.locator('details').getByLabel('Prison release form').check();
  await page.getByRole('button', { name: 'Show another way' }).click();
  await expect(
    page.getByRole('heading', { name: 'We do not have a confirmed way yet' })
  ).toBeFocused();
  await expect(page.getByRole('link', { name: '(804) 662-6200' })).toHaveAttribute(
    'href',
    /^tel:/
  );
});

test('a lost connection keeps every answer and says what happened', async ({ page }) => {
  await page.goto('/virginia-id');
  await page.route('**/virginia-id', route =>
    route.request().method() === 'POST' ? route.abort() : route.continue()
  );
  await answerCaseOne(page);
  await expect(page.getByText('Your answers are still here.')).toBeVisible();
  await expect(page.getByLabel('Prison release form').first()).toBeChecked();

  await page.unroute('**/virginia-id');
  await page.getByRole('button', { name: 'Show my route' }).click();
  await expect(stepNames(page)).toHaveCount(2);
});

test('the guide works with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari tabs past checkboxes unless a system setting is on.');
  await page.goto('/virginia-id');
  const focusOn = async (selector: string) => {
    for (let presses = 0; presses < 60; presses += 1) {
      if (await page.locator(`${selector}:focus`).count()) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Tab never reached ${selector}`);
  };
  await focusOn('[name="papers"][value="birth-certificate"]');
  await page.keyboard.press('Space');
  await focusOn('[name="born"]');
  await page.keyboard.press('Space');
  await focusOn('[name="ssn"]');
  await page.keyboard.press('Space');
  await focusOn('[name="address"][value="none"]');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide-result')).toBeFocused();
});

test('mobile acceptance: the guide fits a phone and is accessible', async ({ page }) => {
  await page.goto('/virginia-id');
  await expectAccessible(page);
  await answerCaseOne(page);
  await expect(stepNames(page)).toHaveCount(2);
  await expectAccessible(page);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ).toBeLessThanOrEqual(0);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the guide still gives a route', async ({ page }) => {
    await page.goto('/virginia-id');
    await answerCaseOne(page);
    await expect(stepNames(page)).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Save my route' })).toBeHidden();
  });
});

test('a route is kept through sign-in and saved only on request', async ({ page }) => {
  const email = `guide-${crypto.randomUUID()}@example.invalid`;
  await page.goto('/virginia-id');
  await answerCaseOne(page);
  await page.getByRole('button', { name: 'Save my route' }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fvirginia-id%2Fsave$/);

  await page.goto(await emailedLink(email, '/virginia-id/save'));
  await page.getByRole('button', { name: 'Continue to Pathfinder' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/virginia-id/save`);
  await expect(page.getByText(email).first()).toBeVisible();
  await expect(stepNames(page)).toHaveCount(2);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Save this route' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(page.getByRole('heading', { name: 'Get your birth certificate' })).toBeVisible();
  await expect(page.getByText('Prison release form').first()).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('pf-va-id-answers'))).toBeNull();
});

test('a route left on a shared device can be deleted, not saved', async ({ page }) => {
  const email = `guide-${crypto.randomUUID()}@example.invalid`;
  await page.goto('/virginia-id');
  await answerCaseOne(page);
  await page.getByRole('button', { name: 'Save my route' }).click();
  await expect(page).toHaveURL(/\/signin/);
  // A link asked for without the destination still finds the waiting route.
  await page.goto(await emailedLink(email, '/'));
  await page.getByRole('button', { name: 'Continue to Pathfinder' }).click();
  await page.getByRole('link', { name: /Finish saving it/ }).click();
  await page.getByRole('button', { name: 'Not mine, delete it' }).click();
  await expect(page.getByRole('heading', { name: 'Deleted from this device' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Finish saving it/ })).toHaveCount(0);
});
