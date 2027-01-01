import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { db, sessions, users } from '@pathfinder/core';
import { eq } from 'drizzle-orm';

const userIds = new Set<string>();

async function expectNoSeriousAccessibilityViolations(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(violation => ['serious', 'critical'].includes(violation.impact ?? '')),
    results.violations.map(violation => `${violation.id}: ${violation.help}`).join('\n')
  ).toEqual([]);
}

const ON_TODAY = ['SD-001', 'SD-003', 'SD-004', 'SD-006'];

/** Four made-up people sit behind a disclosure on a blank Today. The Account page has everyone. */
async function loadDemonstration(page: import('@playwright/test').Page, scenario = 'SD-001') {
  const today = ON_TODAY.includes(scenario);
  if (today) await page.getByText('Try it with a made-up person first').click();
  else await page.goto('/account');
  await page.getByLabel('Someone who…').selectOption(scenario);
  if (!today) await page.getByLabel(/Replace what is on my Route now/).check();
  await page.getByRole('button', { name: 'Show me their Route' }).click();
}

test.beforeEach(async ({ context }, testInfo) => {
  const suffix = `${testInfo.project.name}-${testInfo.workerIndex}-${crypto.randomUUID()}`;
  const userId = `e2e-${suffix}`;
  const sessionToken = `e2e-session-${suffix}`;
  userIds.add(userId);

  await db.insert(users).values({
    id: userId,
    email: `${suffix}@example.invalid`,
    emailVerified: new Date(),
  });
  await db.insert(sessions).values({
    sessionToken,
    userId,
    expires: new Date(Date.now() + 60 * 60_000),
  });
  await context.addCookies([
    {
      name: 'authjs.session-token',
      value: sessionToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      secure: false,
      expires: Math.floor(Date.now() / 1000) + 60 * 60,
    },
  ]);
});

test.afterAll(async () => {
  for (const userId of userIds) {
    await db.delete(users).where(eq(users.id, userId));
  }
});

test('AT-001, AT-002, and AT-008: seeded Route completes and explains a meaningful Reroute', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Start with food, or with what you know' })).toBeVisible();

  await loadDemonstration(page);

  await expect(
    page.getByRole('heading', { name: 'Obtain a state identification card' })
  ).toBeVisible();
  await page.getByText('What decided its place').click();
  await expect(page.getByText('Another step cannot start until it is done.')).toBeVisible();
  await expect(page.getByText('It opens two or more steps.')).toBeVisible();

  await page.getByRole('button', { name: 'I did this', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: /^Done: / });
  await expect(dialog).toBeVisible();
  const row = (label: string) => dialog.locator('dt', { hasText: label }).locator('..').locator('dd');
  const available = row('You can also do');
  await expect(row('Next')).toContainText('Complete employment onboarding at Harbor Light Logistics');
  await expect(available).toContainText('Submit the housing application at Riverside Commons');
  await expect(available).toContainText('Open a checking account');
  await dialog.getByRole('button', { name: 'Back to your Route' }).click();

  await page.getByRole('link', { name: 'Route History' }).click();
  const events = page.locator('main ol > li');
  await expect(events).toHaveCount(2);
  await expect(events.first()).toContainText('Done: Obtain a state identification card');
  await expect(events.first()).toContainText('Next: Complete employment onboarding at Harbor Light Logistics');
  await events.first().getByText('What else changed').click();
  await expect(events.first().getByText('Submit the housing application', { exact: false })).toBeVisible();
  await expect(events.nth(1)).toContainText('Added:');
});

test('AT-003 and AT-004: a Proposed Fact cannot affect the Route until confirmation', async ({
  page,
}) => {
  await page.goto('/');
  await loadDemonstration(page);
  await expect(
    page.getByRole('heading', { name: 'Obtain a state identification card' })
  ).toBeVisible();

  await page.getByRole('link', { name: 'Facts', exact: true }).click();
  await page.getByRole('tab', { name: 'Add it yourself' }).click();
  await page.getByLabel('What needs to happen?').fill('Apply for a transit pass');
  await page.getByLabel('More detail').fill('Bring the Confirmed state identification card.');
  await page.getByRole('button', { name: 'Add for review' }).click();
  await expect(page.getByText('Added as a Proposed Fact. Check it below, then confirm it.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Apply for a transit pass' })).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(
    page.getByRole('heading', { name: 'Obtain a state identification card' })
  ).toBeVisible();
  await expect(page.getByText(/Proposed Facts don't affect your Route until you confirm them/)).toBeVisible();

  await page.getByRole('link', { name: 'Facts', exact: true }).click();
  const proposedCard = page.locator('li').filter({
    has: page.getByRole('heading', { name: 'Apply for a transit pass' }),
  });
  await proposedCard.getByRole('button', { name: 'Confirm' }).click();

  const dialog = page.getByRole('dialog', { name: 'You confirmed a fact' });
  await expect(dialog).toBeVisible();
  const added = dialog.locator('dt', { hasText: 'Added to your Route' }).locator('..').locator('dd');
  await expect(added).toHaveText('Apply for a transit pass');
});

test('guided intake exposes every canonical user-facing Fact type', async ({ page }) => {
  await page.goto('/');
  await loadDemonstration(page);
  await expect(page.getByRole('heading', { name: 'Obtain a state identification card' })).toBeVisible();
  await page.getByRole('link', { name: 'Facts', exact: true }).click();
  await page.getByRole('tab', { name: 'Add it yourself' }).click();

  const factKind = page.getByLabel('What are you adding?');
  await expect(factKind.locator('option')).toHaveText([
    'Something to do',
    'An appointment I must keep',
    'A due date',
    'Something needed first',
    'Something stopping me now',
    'Something that limits me',
    'What I am working toward',
  ]);

  await factKind.selectOption('CONSTRAINT');
  await page.getByLabel('What is it?').fill('Morning transportation is unavailable');
  await page.getByLabel('Which step does it affect?').selectOption({
    label: 'Complete employment onboarding at Harbor Light Logistics',
  });
  await page.getByLabel('Which step takes care of it? (optional)').selectOption({
    label: 'Obtain a state identification card',
  });
  await page.getByRole('button', { name: 'Add for review' }).click();

  await expect(page.getByText('Added as a Proposed Fact. Check it below, then confirm it.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Morning transportation is unavailable' })).toBeVisible();
  await expect(page.getByText('Limit', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { name: 'Obtain a state identification card' })).toBeVisible();
});

test('first-use guided intake leads from Fact type to Proposed review', async ({ page }) => {
  await page.goto('/facts');
  await page.getByRole('tab', { name: 'Add it yourself' }).click();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await page.getByLabel('What are you adding?').selectOption('ACTION');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await page.getByLabel('What needs to happen?').fill('Call the identification office');
  await page.getByRole('button', { name: 'Add for review' }).click();
  await expect(page.getByText('Step 3 of 3')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Call the identification office' })).toBeVisible();
});

test('every confirmed Fact type can start a proposed change with inspectable evidence', async ({ page }) => {
  await page.goto('/');
  await loadDemonstration(page, 'SD-003');
  await expect(page.getByRole('heading', { name: 'Call your supervision officer' })).toBeVisible();
  await page.getByRole('link', { name: 'Facts', exact: true }).click();

  const proposed = page.locator('li').filter({
    has: page.getByRole('heading', { name: 'Reliable transportation is temporarily unavailable.' }),
  });
  await proposed.getByRole('button', { name: 'Confirm' }).click();
  const dialog = page.getByRole('dialog', { name: 'You confirmed a fact' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();

  const confirmed = page.locator('li').filter({
    hasText: 'Reliable transportation is temporarily unavailable.',
  });
  await confirmed.getByText('Where this came from').click();
  await expect(confirmed.locator('details li')).toHaveCount(2);
  await confirmed.getByRole('button', { name: 'Change' }).click();
  await confirmed.getByLabel('What it should say').fill('Transportation is available after 10:00 AM.');
  await confirmed.getByRole('button', { name: 'Save change' }).click();
  await expect(page.getByText(/Until then your Route uses the old version/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Transportation is available after 10:00 AM.' })).toBeVisible();
  await expect(page.locator('li:focus')).toContainText('Transportation is available after 10:00 AM.');
});

test('deadline intake derives urgency without exposing a ranking control', async ({ page }) => {
  await page.goto('/');
  await loadDemonstration(page);
  await page.getByRole('link', { name: 'Facts', exact: true }).click();
  await page.getByRole('tab', { name: 'Add it yourself' }).click();
  await page.getByLabel('What are you adding?').selectOption('DEADLINE');
  const dueDate = page.getByLabel('Due date and time');
  if ((await dueDate.count()) === 0) {
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByLabel('How strongly should this deadline affect the Route?')).toHaveCount(0);
  await dueDate.fill('2030-06-03T12:00');
  await expect(page.getByText(/works out how urgent it is from the date/)).toBeVisible();
});

test('seeded demonstration catalog selects the completed Route scenario', async ({ page }) => {
  await loadDemonstration(page, 'SD-010');

  await expect(
    page.getByRole('heading', { name: 'Every step on your Route is done' })
  ).toBeVisible();
});

const scenarioFocusExpectations = [
  ['SD-001', 'Obtain a state identification card'],
  ['SD-002', 'Complete employment onboarding at Harbor Light Logistics'],
  ['SD-003', 'Call your supervision officer'],
  ['SD-004', 'Complete the housing application'],
  ['SD-005', 'Complete an optional worksheet'],
  ['SD-006', 'Attend orientation'],
  ['SD-007', 'Obtain a state identification card'],
  ['SD-008', 'Obtain a state identification card'],
  ['SD-009', 'Obtain a state identification card'],
] as const;

for (const [scenarioId, focusTitle] of scenarioFocusExpectations) {
  test(`${scenarioId}: canonical scenario opens with the expected Focus Action`, async ({ page }) => {
    await page.goto('/');
    await loadDemonstration(page, scenarioId);
    await expect(page.getByRole('heading', { name: focusTitle })).toBeVisible();
  });
}

const proposedDomainScenarios = [
  ['SD-003', 'Call your supervision officer', 'Reliable transportation is temporarily unavailable.', 'Restore transportation access'],
  ['SD-004', 'Complete the housing application', 'The fictional housing denial must be reviewed first.', 'Request a housing denial review'],
  ['SD-005', 'Complete an optional worksheet', 'Attend the required supervision check-in', 'Resolve the work schedule conflict'],
  ['SD-006', 'Attend orientation', 'Paperwork submission deadline', 'Submit time-sensitive paperwork'],
] as const;

for (const [scenarioId, initialFocus, proposedTitle, expectedFocus] of proposedDomainScenarios) {
  test(`${scenarioId}: confirming the canonical domain Fact produces the expected Reroute`, async ({ page }) => {
    await page.goto('/');
    await loadDemonstration(page, scenarioId);
    // The seed is an asynchronous client mutation. Synchronize on its visible
    // outcome before navigating so the test exercises the resulting scenario.
    await expect(page.getByRole('heading', { name: initialFocus })).toBeVisible();
    await page.getByRole('link', { name: 'Facts', exact: true }).click();
    const proposed = page.locator('li').filter({ has: page.getByRole('heading', { name: proposedTitle }) });
    await proposed.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByRole('dialog', { name: 'You confirmed a fact' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await page.getByRole('link', { name: 'Today' }).click();
    await expect(page.getByRole('heading', { name: expectedFocus })).toBeVisible();
  });
}

test('demonstration mode requires an explicit replacement confirmation', async ({ page }) => {
  await page.goto('/');
  await loadDemonstration(page);
  await expect(page.getByRole('heading', { name: 'Obtain a state identification card' })).toBeVisible();
  await page.getByRole('link', { name: 'Account' }).click();
  await page.getByLabel('Someone who…').selectOption('SD-010');
  const load = page.getByRole('button', { name: 'Show me their Route' });
  await expect(load).toBeDisabled();
  await page.getByLabel(/Replace what is on my Route now/).check();
  await load.click();
  await expect(page.getByRole('heading', { name: 'Every step on your Route is done' })).toBeVisible();

  // The made-up person is named for as long as they are loaded, and can be cleared.
  const banner = page.getByRole('complementary', { name: 'Made-up person' });
  await banner.getByRole('button', { name: 'Clear it and start mine' }).click();
  await banner.getByRole('button', { name: 'Clear everything' }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByText('Try it with a made-up person first')).toBeVisible();
});

test('a real Route is never offered a demonstration that would replace it', async ({ page }) => {
  await confirmFact(page, 'ACTION', openAction('Call the clinic'));
  await page.goto('/account');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByLabel('Someone who…')).toHaveCount(0);
});

test('a step can be finished and undone from the Route page, and the page prints open', async ({ page }) => {
  await confirmFact(page, 'ACTION', openAction('Call the clinic'));
  await confirmFact(page, 'ACTION', openAction('Open an account'));
  await page.goto('/route');
  await page.getByRole('button', { name: /^Open an account/ }).click();
  await page.getByRole('button', { name: 'I did this: Open an account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Done: Open an account' });
  await dialog.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: /^Open an account/ })).toBeVisible();

  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  for (const step of await page.locator('main ol button[aria-expanded]').all()) {
    await expect(step).toHaveAttribute('aria-expanded', 'true');
  }
});

test('an appointment takes two answers, and its date can be corrected', async ({ page }) => {
  await confirmFact(page, 'ACTION', openAction('Call the clinic'));
  const local = (days: number) =>
    page.evaluate(offset => {
      const day = new Date();
      day.setDate(day.getDate() + offset);
      const pad = (part: number) => String(part).padStart(2, '0');
      return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T10:30`;
    }, days);
  await page.goto('/');
  await page.getByRole('button', { name: 'Add an appointment' }).click();
  await page.getByLabel('What is it?').fill('Meet my probation officer');
  await page.getByLabel('When?').fill(await local(-1));
  await page.getByRole('button', { name: 'Save appointment' }).click();
  await expect(page.getByText('This date has passed. Check it.')).toBeVisible();
  await page.getByLabel('When?').fill(await local(2));
  await page.getByRole('button', { name: 'Save appointment' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add an appointment' })).toBeFocused();
  const list = page.getByRole('region', { name: 'Your appointments' });
  await expect(list).toContainText('Meet my probation officer');

  await page.goto('/facts');
  const fact = page.locator('li').filter({ hasText: 'Meet my probation officer' });
  await fact.getByRole('button', { name: 'Change' }).click();
  await fact.getByLabel('Date and time').fill(await local(3));
  await fact.getByRole('button', { name: 'Save change' }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Your appointment changed' });
  await expect(dialog).toContainText('Moved from');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator(':focus')).toHaveCount(1);
  await page.goto('/history');
  await expect(page.locator('main ol > li').first()).toContainText('Meet my probation officer: Moved from');
  await page.goto('/');
  await expect(list.locator('time')).toHaveCount(1);
  const moved = await page.evaluate(value => new Date(value).toISOString(), await local(3));
  await expect(list.locator('time')).toHaveAttribute('datetime', moved);

  // The same change from its own card, in one step, then taken off.
  await list.getByRole('button', { name: 'Change: Meet my probation officer' }).click();
  await list.getByLabel('When?').fill(await local(4));
  await list.getByRole('button', { name: 'Save appointment' }).click();
  await expect(list.getByText('Saved.')).toBeVisible();
  const again = await page.evaluate(value => new Date(value).toISOString(), await local(4));
  await expect(list.locator('time')).toHaveAttribute('datetime', again);
  await expect(list.getByRole('button', { name: /^Change: / })).toBeFocused();
  await list.getByRole('button', { name: /^Change: / }).click();
  await expectNoSeriousAccessibilityViolations(page);
  await list.getByRole('button', { name: 'Take it off' }).click();
  await list.getByRole('button', { name: 'Yes, take it off' }).click();
  await expect(page.getByText('Taken off: Meet my probation officer')).toBeVisible();
  await expect(list).toHaveCount(0);
  await expect(page.getByText('It is at the top of this page.')).toHaveCount(0);
});

test('accessibility gate: primary signed-in surfaces have no serious violations', async ({ page }) => {
  await page.goto('/');
  await loadDemonstration(page);
  for (const href of ['/', '/route', '/facts', '/history', '/account']) {
    await page.goto(href);
    await expect(page.locator('main')).toBeVisible();
    await expectNoSeriousAccessibilityViolations(page);
  }
});

test('keyboard and reduced-motion gate: fact capture remains operable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/facts');
  await page.getByRole('tab', { name: 'Paste a document' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Add it yourself' })).toBeFocused();
  await expect(page.getByLabel('What are you adding?')).toBeVisible();
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
});

test('mobile acceptance: the Focus Action and Reroute remain available at 390px', async ({
  page,
}) => {
  await page.goto('/');
  await loadDemonstration(page);
  await expect(
    page.getByRole('heading', { name: 'Obtain a state identification card' })
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();

  await page.getByRole('button', { name: 'I did this', exact: true }).click();
  await expect(page.getByRole('dialog', { name: /^Done: / })).toBeVisible();
});

type Page = import('@playwright/test').Page;

async function mutateFact(page: Page, data: Record<string, unknown>) {
  const response = await page.request.post('/api/facts', {
    data: { ...data, idempotencyKey: crypto.randomUUID() },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()).fact.id as string;
}
const proposeFact = (page: Page, key: string, value: Record<string, unknown>) =>
  mutateFact(page, { action: 'propose', payload: { key, value }, provenance: { source: 'user_input' } });
async function confirmFact(page: Page, key: string, value: Record<string, unknown>) {
  const factId = await proposeFact(page, key, value);
  await mutateFact(page, { action: 'confirm', factId });
  return factId;
}
const openAction = (title: string) => ({ title, description: '', status: 'OPEN' });
// The shape extraction stores: it names the affected Action and nothing that resolves it.
const unlinkedRequirement = (targetActionId: string) => ({
  description: 'A state ID card',
  status: 'UNSATISFIED',
  hardness: 'HARD',
  targetActionId,
});

test('a Requirement linked at confirmation unblocks its Action when the resolving Action is done', async ({ page }) => {
  const job = await confirmFact(page, 'ACTION', openAction('Start the job'));
  await confirmFact(page, 'ACTION', openAction('Get your state ID'));
  await proposeFact(page, 'REQUIREMENT', unlinkedRequirement(job));

  await page.goto('/facts');
  const card = page.locator('li').filter({ has: page.getByRole('heading', { name: 'A state ID card' }) });
  const resolver = card.getByLabel('Which step takes care of this?');
  await expect(resolver.getByRole('option', { name: 'Start the job' })).toHaveCount(0);
  await resolver.selectOption({ label: 'Get your state ID' });
  await card.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Get your state ID' })).toBeVisible();
  await page.getByRole('button', { name: 'I did this', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Back to your Route' }).click();
  await expect(page.getByRole('heading', { name: 'Start the job' })).toBeVisible();
});

test('a step nothing resolves says so, and a correction links the resolving Action', async ({ page }) => {
  const job = await confirmFact(page, 'ACTION', openAction('Start the job'));
  await confirmFact(page, 'ACTION', openAction('Get your state ID'));
  await confirmFact(page, 'REQUIREMENT', unlinkedRequirement(job));

  await page.goto('/route');
  await page.getByRole('button', { name: /Start the job/ }).click();
  await expect(page.getByText(/Nothing on your Route takes care of this yet/)).toBeVisible();
  await page.getByRole('link', { name: 'Fix this in Facts' }).click();

  const confirmed = page.locator('li').filter({ hasText: 'A state ID card' });
  await confirmed.getByRole('button', { name: 'Change' }).click();
  await confirmed.getByLabel('Which step takes care of this?').selectOption({ label: 'Get your state ID' });
  await confirmed.getByRole('button', { name: 'Save change' }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.goto('/route');
  await page.getByRole('button', { name: /Start the job/ }).click();
  await expect(page.getByText('Waiting on: Get your state ID')).toBeVisible();
  await expect(page.getByText(/Nothing on your Route takes care of this yet/)).toHaveCount(0);
});

test('a Confirmed check-in appears on Today and Route', async ({ page }) => {
  await confirmFact(page, 'ACTION', openAction('Call the clinic'));
  const startAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
  await confirmFact(page, 'OBLIGATION', { title: 'Supervision check-in', status: 'ACTIVE', startAt });

  for (const path of ['/', '/route']) {
    await page.goto(path);
    const obligations = page.getByRole('region', { name: 'Your appointments' });
    await expect(obligations.getByText('Supervision check-in')).toBeVisible();
    await expect(obligations.locator('time')).toHaveAttribute('datetime', startAt);
    await expectNoSeriousAccessibilityViolations(page);
  }
});

test.describe('in a reader\'s own time zone', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('a deadline tonight reads as today on Today and Route', async ({ page }) => {
    const form = await confirmFact(page, 'ACTION', openAction('Submit the form'));
    await page.goto('/');
    const due = await page.evaluate(() => {
      const tonight = new Date();
      tonight.setHours(23, 59, 0, 0);
      return {
        iso: tonight.toISOString(),
        local: tonight.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      };
    });
    // 11:59 PM in New York is always the next day in UTC.
    const utcDate = due.iso.slice(0, 10);
    await confirmFact(page, 'DEADLINE', { title: 'Form deadline', dueAt: due.iso, targetActionId: form });

    for (const path of ['/', '/route']) {
      await page.goto(path);
      await expect(page.getByText('because of its due date')).toBeVisible();
      await expect(page.locator('main time').first()).toContainText(due.local);
      await expect(page.locator('main')).not.toContainText(utcDate);
    }
  });
});

test('a mistaken completion can be undone at once or later from the Route', async ({ page }) => {
  await confirmFact(page, 'ACTION', openAction('Get your state ID'));
  await page.goto('/');
  await page.getByRole('button', { name: 'I did this', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Get your state ID' })).toBeVisible();

  await page.getByRole('button', { name: 'I did this', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Back to your Route' }).click();
  await page.goto('/route');
  await page.getByRole('button', { name: '1 done' }).click();
  await page.getByRole('button', { name: 'Not done: Get your state ID' }).click();
  await expect(page.getByRole('dialog', { name: 'Back on your Route: Get your state ID' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Back to your Route' }).click();
  await expect(page.getByRole('button', { name: /^Get your state ID/ })).toContainText('Focus');
});
