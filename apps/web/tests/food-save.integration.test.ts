import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  auditEvents,
  db,
  facts,
  idempotencyRecords,
  users,
  type FoodAnswers,
  type GuideAnswers,
} from '@pathfinder/core';
import { eq } from 'drizzle-orm';

let userId = 'food-save';
vi.mock('@/auth', () => ({
  auth: vi.fn(async () => ({ user: { id: userId, email: `${userId}@example.invalid` } })),
}));

import { POST as completeAction } from '../src/app/api/actions/complete/route';
import { GET as getRoute } from '../src/app/api/route/route';
import { POST as saveFood } from '../src/app/api/guide/virginia-food/save/route';
import { POST as saveId } from '../src/app/api/guide/virginia-id/save/route';
import { virginiaToday } from '../src/lib/guide/answers';

const integration = describe.skipIf(!process.env.POSTGRES_URL);
const created: string[] = [];
const today = virginiaToday();

const food = {
  citizen: 'yes',
  staying: 'housed',
  money: 'under-150',
  identity: ['prison-form'],
  ssnKnown: true,
} satisfies FoodAnswers;
/** Ready to file today, and the prison form gives it a last day. */
const readyId: GuideAnswers = {
  papers: ['prison-form', 'birth-certificate', 'lease', 'ssn-known'],
  born: 'virginia',
  formIssuedOn: addDays(today, -28),
  releasedOn: addDays(today, -28),
};
/** Ready to file today, with no last day. */
const relaxedId: GuideAnswers = {
  papers: ['birth-certificate', 'lease', 'bank-statement', 'ssn-known'],
  born: 'virginia',
};

type Step = { actionId: string; status: string; guide?: { stepKey: string; notice?: string } };

function post(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
const save = async (
  handler: typeof saveFood,
  answers: FoodAnswers | GuideAnswers,
  replaceExisting = false
) => {
  const response = await handler(
    post('/save', { answers, replaceExisting, idempotencyKey: crypto.randomUUID() })
  );
  return { status: response.status, body: await response.json() };
};
const steps = async (): Promise<Step[]> =>
  (await (await getRoute(new Request('http://localhost/api/route'))).json()).route.steps;
const keys = async () => (await steps()).map(step => step.guide?.stepKey);
const idsOf = async (guide: string) =>
  (await db.select().from(facts).where(eq(facts.userId, userId)))
    .filter(row => row.status === 'CONFIRMED' && row.factText.includes(`"guide":"${guide}"`))
    .map(row => row.id)
    .sort();

const FULL = ['apply-snap', 'ask-medicaid', 'interview', 'send-papers', 'three-months'];

integration('saving a food route', () => {
  beforeEach(async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    vi.stubEnv('FOOD_GUIDE', 'on');
    userId = `food-save-${crypto.randomUUID()}`;
    created.push(userId);
    await db.insert(users).values({ id: userId, email: `${userId}@example.invalid` });
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of created) await db.delete(users).where(eq(users.id, id));
  });

  it('saves the full route in order, notice included, and changes nothing the second time', async () => {
    expect(await save(saveFood, food)).toMatchObject({ status: 200, body: { outcome: 'saved' } });
    expect(await keys()).toEqual(FULL);
    expect((await steps())[0].guide?.notice).toContain('866-534-5243');
    expect(await save(saveFood, food)).toMatchObject({ body: { outcome: 'unchanged' } });
  });

  it('keeps each guide’s route when the other is saved or replaced', async () => {
    await save(saveId, relaxedId);
    const idSteps = await idsOf('va-id');
    expect(await save(saveFood, food)).toMatchObject({ body: { outcome: 'saved' } });
    expect(await idsOf('va-id')).toEqual(idSteps);

    const foodSteps = await idsOf('va-food');
    expect((await save(saveId, readyId)).body).toMatchObject({ error_code: 'GUIDE_EXISTS' });
    expect((await save(saveId, readyId, true)).body).toMatchObject({ outcome: 'replaced' });
    expect(await idsOf('va-food')).toEqual(foodSteps);

    const newIdSteps = await idsOf('va-id');
    const refused = await save(saveFood, { ...food, ssnKnown: false });
    expect(refused.body.error).toContain('saved food route');
    expect((await save(saveFood, { ...food, ssnKnown: false }, true)).body).toMatchObject({
      outcome: 'replaced',
    });
    expect(await idsOf('va-id')).toEqual(newIdSteps);
  });

  it('keeps a finished food step finished after the ID route is saved', async () => {
    await save(saveFood, food);
    const { actionId } = (await steps())[0];
    const done = await completeAction(
      post('/api/actions/complete', { actionId, idempotencyKey: crypto.randomUUID() })
    );
    expect(done.status).toBe(200);
    await save(saveId, relaxedId);
    expect((await steps()).find(step => step.actionId === actionId)?.status).toBe('COMPLETED');
  });

  it('puts an ID application that can expire before food, and food before one that cannot', async () => {
    await save(saveFood, food);
    await save(saveId, readyId);
    expect((await keys()).slice(0, 2)).toEqual(['state-id', 'apply-snap']);

    await save(saveId, relaxedId, true);
    const relaxed = await keys();
    expect(relaxed[0]).toBe('apply-snap');
    expect(relaxed.filter(key => FULL.includes(key!))).toEqual(FULL);
  });

  it('refuses answers that lead to no route, and anything it does not know', async () => {
    expect((await save(saveFood, { citizen: 'no' })).status).toBe(422);
    expect((await save(saveFood, { ...food, offense: 'x' } as FoodAnswers)).status).toBe(400);
    vi.stubEnv('FOOD_GUIDE', '');
    expect((await save(saveFood, food)).status).toBe(404);
  });

  it('stores no answers beside the steps', async () => {
    await save(saveFood, { ...food, money: 'rent-over' });
    const stored = JSON.stringify([
      await db.select().from(facts).where(eq(facts.userId, userId)),
      await db.select().from(auditEvents).where(eq(auditEvents.userId, userId)),
      await db.select().from(idempotencyRecords).where(eq(idempotencyRecords.userId, userId)),
    ]);
    expect(stored).not.toMatch(/rent-over|ssnKnown|"citizen"/);
  });
});
