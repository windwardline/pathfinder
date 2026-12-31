import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  auditEvents,
  db,
  factEvents,
  facts,
  idempotencyRecords,
  provenance,
  rerouteEvents,
  users,
  type GuideAnswers,
} from '@pathfinder/core';
import { eq } from 'drizzle-orm';

let userId = 'guide-save';
let signedIn = true;
vi.mock('@/auth', () => ({
  auth: vi.fn(async () =>
    signedIn ? { user: { id: userId, email: `${userId}@example.invalid` } } : null
  ),
}));

import { POST as completeAction } from '../src/app/api/actions/complete/route';
import { POST as mutateFact } from '../src/app/api/facts/route';
import { GET as getRoute } from '../src/app/api/route/route';
import { POST as saveGuide } from '../src/app/api/guide/virginia-id/save/route';
import { addDays } from '@pathfinder/core';
import { virginiaToday } from '../src/lib/guide/answers';

const integration = describe.skipIf(!process.env.POSTGRES_URL);
const created: string[] = [];
const today = virginiaToday();

const prisonForm: GuideAnswers = {
  papers: ['prison-form', 'shelter-agreement', 'ssn-known'],
  born: 'virginia',
  formIssuedOn: addDays(today, -28),
  releasedOn: addDays(today, -27),
};
const probation: GuideAnswers = { papers: ['probation-form', 'ssn-known'], born: 'virginia' };
const relative: GuideAnswers = { papers: ['relative-with-id', 'ssn-known'], born: 'virginia' };
const hasCertificate: GuideAnswers = {
  papers: ['birth-certificate', 'ssn-known'],
  born: 'virginia',
};

function post(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
const save = (answers: unknown, extra: Record<string, unknown> = {}) =>
  saveGuide(
    post('/api/guide/virginia-id/save', {
      answers,
      idempotencyKey: crypto.randomUUID(),
      ...extra,
    })
  );
const steps = async () => (await (await getRoute(new Request('http://localhost/api/route'))).json()).route.steps;
const keys = async () =>
  (await steps()).map((step: { guide?: { stepKey: string }; title: string }) => step.guide?.stepKey ?? step.title);
const idOf = async (key: string) =>
  (await steps()).find((step: { guide?: { stepKey: string } }) => step.guide?.stepKey === key).actionId;
const count = async (table: typeof facts | typeof rerouteEvents) =>
  (await db.select().from(table).where(eq(table.userId, userId))).length;

async function confirmFact(payload: unknown) {
  const proposed = await mutateFact(
    post('/api/facts', {
      action: 'propose',
      payload,
      provenance: { source: 'user_input' },
      idempotencyKey: crypto.randomUUID(),
    })
  );
  const { fact } = await proposed.json();
  const confirmed = await mutateFact(
    post('/api/facts', {
      action: 'confirm',
      factId: fact.id,
      confirmationMethod: 'USER_REVIEW',
      idempotencyKey: crypto.randomUUID(),
    })
  );
  expect(confirmed.status).toBe(200);
  return fact.id as string;
}
const action = (title: string) => ({ key: 'ACTION', value: { title, description: '', status: 'OPEN' } });
const waitsFor = (sourceId: string, targetId: string) => ({
  key: 'DEPENDENCY',
  value: { sourceId, targetId, type: 'BLOCKS' },
});

integration('saving a guide route', () => {
  beforeEach(async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    signedIn = true;
    userId = `guide-save-${crypto.randomUUID()}`;
    created.push(userId);
    await db.insert(users).values({ id: userId, email: `${userId}@example.invalid` });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of created) await db.delete(users).where(eq(users.id, id));
  });

  it('saves case 1 as Confirmed Facts, birth certificate first', async () => {
    const response = await save(prisonForm);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ outcome: 'saved' });
    expect(await keys()).toEqual(['birth-certificate-dmv', 'state-id']);
    const saved = await steps();
    expect(saved[0]).toMatchObject({
      status: 'FOCUS',
      guide: { bring: ['Prison release form'], source: { checkedOn: '2026-12-31' } },
    });
    expect(saved[1].deadline).toBeTruthy();
    const records = await db.select().from(provenance).where(eq(provenance.userId, userId));
    expect(records.map(record => record.sourceReference)).toContain(
      'va-id/2027.2#va-id.step.birth-certificate-dmv'
    );
    expect(new Set(records.map(record => record.sourceType))).toEqual(new Set(['VERIFIED_RULE']));
    expect(await count(rerouteEvents)).toBe(1);
  });

  it('changes nothing when the same answers are saved twice', async () => {
    await save(prisonForm);
    const before = [await count(facts), await count(rerouteEvents)];
    expect(await (await save(prisonForm)).json()).toMatchObject({ outcome: 'unchanged' });
    expect([await count(facts), await count(rerouteEvents)]).toEqual(before);
  });

  it("asks before replacing, then keeps completed steps and the person's own Facts", async () => {
    await confirmFact(action('Call my sister'));
    await save(probation);
    await completeAction(
      post('/api/actions/complete', {
        actionId: await idOf('birth-certificate-dmv'),
        idempotencyKey: crypto.randomUUID(),
      })
    );

    const asked = await save(hasCertificate);
    expect(asked.status).toBe(409);
    expect(await asked.json()).toMatchObject({ error_code: 'GUIDE_EXISTS' });

    expect(await (await save(hasCertificate, { replaceExisting: true })).json()).toMatchObject({
      outcome: 'replaced',
    });
    const after = await steps();
    expect(
      after.map((step: { guide?: { stepKey: string }; title: string; status: string }) => [
        step.guide?.stepKey ?? step.title,
        step.status,
      ])
    ).toEqual(
      expect.arrayContaining([
        ['gather-address', 'FOCUS'],
        ['state-id', 'BLOCKED'],
        ['Call my sister', 'UPCOMING'],
        ['birth-certificate-dmv', 'COMPLETED'],
      ])
    );
    expect(after).toHaveLength(4);
  });

  it('saves every step the person was shown, even one they once finished', async () => {
    const lease: GuideAnswers = { papers: ['birth-certificate', 'lease', 'ssn-known'], born: 'virginia' };
    await save(lease);
    await completeAction(
      post('/api/actions/complete', {
        actionId: await idOf('gather-address'),
        idempotencyKey: crypto.randomUUID(),
      })
    );
    // DMV refuses the lease, so the address proofs have to be gathered again.
    await save(hasCertificate, { replaceExisting: true });
    expect((await steps())[0]).toMatchObject({
      status: 'FOCUS',
      guide: { stepKey: 'gather-address' },
    });
  });

  it('lets a person take off a step that others wait on, and add it back', async () => {
    await save(prisonForm);
    const expire = async (key: string) =>
      mutateFact(
        post('/api/facts', {
          action: 'expire',
          factId: await idOf(key),
          reasonCode: 'USER_MARKED_EXPIRED',
          idempotencyKey: crypto.randomUUID(),
        })
      );
    expect((await expire('birth-certificate-dmv')).status).toBe(200);
    expect(await keys()).toEqual(['state-id']);
    expect(await (await save(prisonForm, { replaceExisting: true })).json()).toMatchObject({
      outcome: 'replaced',
    });
    expect(await keys()).toEqual(['birth-certificate-dmv', 'state-id']);

    expect((await expire('state-id')).status).toBe(200);
    expect(await keys()).toEqual(['birth-certificate-dmv']);
  });

  it('is not fooled by a finished step from an earlier plan', async () => {
    await save(prisonForm);
    await completeAction(
      post('/api/actions/complete', {
        actionId: await idOf('birth-certificate-dmv'),
        idempotencyKey: crypto.randomUUID(),
      })
    );
    await save(hasCertificate, { replaceExisting: true });
    expect(
      await (await save(prisonForm, { replaceExisting: true })).json()
    ).toMatchObject({ outcome: 'replaced' });
    expect(await keys()).toEqual([
      'birth-certificate-dmv',
      'state-id',
      'birth-certificate-dmv',
    ]);
  });

  it('keeps a link the person made to a step that is in both plans', async () => {
    await save(prisonForm);
    const job = await confirmFact(action('Start the job'));
    await confirmFact(waitsFor(await idOf('state-id'), job));

    expect((await save(probation, { replaceExisting: true })).status).toBe(200);
    const after = await steps();
    expect(after.find((step: { actionId: string }) => step.actionId === job)).toMatchObject({
      status: 'BLOCKED',
      blockedBy: ['Apply for your state ID'],
    });
  });

  it('refuses to drop a step the person linked to, and names it', async () => {
    await save(prisonForm);
    const job = await confirmFact(action('Start the job'));
    await confirmFact(waitsFor(await idOf('birth-certificate-dmv'), job));
    const before = await keys();

    const refused = await save(relative, { replaceExisting: true });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({
      error_code: 'GUIDE_STEP_IN_USE',
      message: expect.stringContaining('Get your birth certificate'),
    });
    expect(await keys()).toEqual(before);
  });

  it('keeps the guide record through a correction, and never accepts one from a client', async () => {
    await save(prisonForm);
    const id = await idOf('birth-certificate-dmv');
    const correction = await mutateFact(
      post('/api/facts', {
        action: 'supersede',
        factId: id,
        replacementPayload: action('Order my birth certificate'),
        reasonCode: 'USER_CORRECTION',
        provenance: { source: 'user_correction' },
        idempotencyKey: crypto.randomUUID(),
      })
    );
    const { fact } = await correction.json();
    await mutateFact(
      post('/api/facts', {
        action: 'confirm',
        factId: fact.id,
        confirmationMethod: 'USER_REVIEW',
        idempotencyKey: crypto.randomUUID(),
      })
    );
    expect((await steps())[0]).toMatchObject({
      title: 'Order my birth certificate',
      guide: { stepKey: 'birth-certificate-dmv' },
    });

    const forged = await confirmFact({ ...action('Forged'), guide: { guide: 'va-id' } });
    expect(
      (await steps()).find((step: { actionId: string }) => step.actionId === forged)
    ).not.toHaveProperty('guide');
  });

  it('works out the route itself, and rejects answers it does not know', async () => {
    expect((await save({ ...prisonForm, steps: ['state-id'] })).status).toBe(400);
    expect((await save({ papers: ['state-id'], born: 'virginia' })).status).toBe(400);
    const none = await save({ papers: [], born: 'virginia' });
    expect(none.status).toBe(422);
    expect(await none.json()).toMatchObject({ error_code: 'NO_ROUTE' });
    expect(await count(facts)).toBe(0);
  });

  it('needs a signed-in person and a visible guide', async () => {
    signedIn = false;
    expect((await save(prisonForm)).status).toBe(401);
    signedIn = true;
    vi.stubEnv('ID_GUIDE', '');
    expect((await save(prisonForm)).status).toBe(404);
    expect(await count(facts)).toBe(0);
  });

  it('stores no answers beside the steps', async () => {
    await save(prisonForm);
    const rows = JSON.stringify([
      await db.select().from(facts).where(eq(facts.userId, userId)),
      await db.select().from(auditEvents).where(eq(auditEvents.userId, userId)),
      await db.select().from(factEvents).where(eq(factEvents.userId, userId)),
      await db.select().from(idempotencyRecords).where(eq(idempotencyRecords.userId, userId)),
    ]);
    for (const answer of [prisonForm.releasedOn!, prisonForm.formIssuedOn!, 'ssn-known']) {
      expect(rows).not.toContain(answer);
    }
  });
});
