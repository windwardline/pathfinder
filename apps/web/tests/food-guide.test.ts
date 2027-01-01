import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOOD_PAPERS, VIRGINIA_FOOD, routeForPlan, type FoodAnswers } from '@pathfinder/core';
import { buildFoodGuide, previewFoodGuide } from '../src/app/virginia-food/actions';
import { FoodRoute } from '../src/components/guide/FoodRoute';
import { parseFoodAnswers } from '../src/lib/food/answers';
import { foodAnswersSchema } from '../src/lib/food/answers-schema';
import { foodResultFor, planFoodRoute } from '../src/lib/food/result';
import { planFor } from '../src/lib/guide/result';
import { foodGuideVisible, openGuides } from '../src/lib/guide/visibility';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
}));

beforeEach(() => vi.stubEnv('FOOD_GUIDE', 'on'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const TODAY = '2027-01-04';
const caseOne = {
  citizen: 'yes',
  staying: 'housed',
  money: 'under-150',
  identity: ['prison-form'],
  ssnKnown: true,
} satisfies FoodAnswers;

const every: FoodAnswers[] = [
  { citizen: 'yes', staying: 'inside' },
  { citizen: 'yes', staying: 'program', treatment: 'no' },
];
for (const place of [
  { staying: 'housed' },
  { staying: 'no-address' },
  { staying: 'program', treatment: 'yes' },
] as const)
  for (const money of ['under-150', 'rent-over', 'neither', 'unsure'] as const)
    for (const identity of [[], ['prison-form'], [...FOOD_PAPERS]] as const)
      for (const ssnKnown of [true, false])
        every.push({ citizen: 'yes', ...place, money, identity: [...identity], ssnKnown });

function steps(answers: FoodAnswers) {
  const result = foodResultFor(answers, TODAY);
  if (result.kind !== 'route') throw new Error('Expected a route.');
  return result.steps;
}
const step = (answers: FoodAnswers, key: string) =>
  steps(answers).find(item => item.guide.stepKey === key)!.guide;

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields))
    for (const item of [value].flat()) data.append(name, item);
  return data;
}
const answered = {
  citizen: 'yes',
  staying: 'housed',
  money: 'under-150',
  identity: 'prison-form',
  ssn: 'yes',
};

describe('what the food guide tells people', () => {
  it('puts the notice in the first step of every route, with legal aid’s number', () => {
    for (const answers of every) {
      const [first] = steps(answers);
      expect(first.guide.notice, JSON.stringify(answers)).toContain('866-534-5243');
      expect(first.guide.notice).toContain('probation or parole');
      expect(first.guide.notice).toContain('drug felony alone');
    }
  });

  it('never promises or denies that the reader will get benefits', () => {
    const promise =
      /\byou (will|won[’']t|do|don[’']t|are|should|can[’']t|cannot|can) (not )?(qualify|be eligible|eligible|get (snap|benefits|food))/i;
    expect('You will get SNAP').toMatch(promise);
    for (const answers of every) {
      const words = renderToStaticMarkup(
        createElement(FoodRoute, { result: foodResultFor(answers, TODAY) })
      );
      expect(words).not.toMatch(promise);
      expect(words).not.toMatch(/voter registration card/i);
    }
  });

  it('asks for seven-day service in every case but the one where money rules it out', () => {
    const says = (money: 'under-150' | 'rent-over' | 'neither' | 'unsure') =>
      JSON.stringify(step({ ...caseOne, money }, 'apply-snap').todo).includes('expedited service');
    expect([says('under-150'), says('rent-over'), says('unsure'), says('neither')]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(JSON.stringify(step({ ...caseOne, money: 'neither' }, 'apply-snap'))).toContain('30 days');
  });

  it('says to bring the prison form only when the person has it, and always a person’s name', () => {
    expect(step(caseOne, 'interview').bring.join()).toContain('Prison release form');
    const without = step({ ...caseOne, identity: ['birth-certificate'] }, 'interview').bring.join();
    expect(without).not.toContain('Prison');
    expect(without).toContain('someone who knows you');
  });

  it('tells someone with no fixed place to describe where they stay and pick up a card', () => {
    const answers = { ...caseOne, staying: 'no-address' } as const;
    expect(step(answers, 'apply-snap').todo?.join()).toContain('Describe where you stay');
    expect(step(answers, 'interview').todo?.join()).toContain('vault card');
    expect(step(caseOne, 'interview').todo?.join()).not.toContain('vault card');
  });

  const applySteps = [
    step(caseOne, 'apply-snap'),
    step({ ...caseOne, money: 'neither' }, 'apply-snap'),
    step({ ...caseOne, staying: 'program', treatment: 'yes' }, 'apply-with-staff'),
  ];

  it('links the form where it tells someone to fill it in', () => {
    for (const apply of applySteps) {
      expect(apply.form?.url).toMatch(/^https:\/\/dss\.virginia\.gov\/.*Application-for-Benefits.*\.pdf$/);
    }
  });

  it('says which page the office needs to check for seven-day service', () => {
    for (const apply of applySteps) {
      expect(apply.todo?.join(' ')).toContain('“Expedited Service for SNAP Benefits”');
      expect(apply.todo?.join(' ')).toContain('phone number');
    }
  });

  it('says the question about voting is optional and does not affect SNAP', () => {
    for (const apply of applySteps) {
      expect(apply.notes.join(' ')).toMatch(/register to vote.*do not have to answer.*does not affect/);
    }
  });

  it('covers people who plan to buy their own food, and parents of someone 21 or younger', () => {
    const notes = step(caseOne, 'apply-snap').notes.join(' ');
    expect(notes).toContain('or plan to');
    expect(notes).toContain('your child who is 21 or younger');
  });

  it('says when proof from Social Security is due, for each speed', () => {
    const due = (money: 'under-150' | 'neither') =>
      step({ ...caseOne, ssnKnown: false, money }, 'ask-ssn').notes.join(' ');
    expect(due('neither')).toContain('before it decides');
    expect(due('neither')).not.toContain('7-day');
    expect(due('under-150')).toContain('With 7-day service');
  });

  it('says to ask for Medicaid on the same trip as SNAP', () => {
    expect(step(caseOne, 'apply-snap').todo).toContain(
      'Ask for Medicaid too. The same office takes it, so one trip can do both.'
    );
  });

  it('sends the papers an office has asked for before paying for a birth certificate', () => {
    const options = { now: new Date(0), newId: (ref: string) => ref };
    const food = planFoodRoute(caseOne, TODAY, options)!.facts;
    const id = planFor(
      { papers: ['prison-form', 'ssn-known'], born: 'virginia', formIssuedOn: '2026-12-20' },
      TODAY,
      options
    );
    if ('kind' in id) throw new Error('Expected a route.');
    const done = ['apply-snap', 'ask-medicaid', 'interview'];
    const facts = [...food, ...id.facts].map(fact =>
      done.includes(fact.id)
        ? { ...fact, payload: { ...fact.payload, value: { ...fact.payload.value, status: 'COMPLETED' } } }
        : fact
    ) as typeof food;
    const [first] = routeForPlan(facts).steps;
    expect(first.title).toBe('Send the papers they ask for');
    expect(first.reasonCodes).toContain('OFFICE_TIME_LIMIT');
  });

  it('tells someone in treatment that it can lift the three-month limit', () => {
    const inTreatment = { ...caseOne, staying: 'program', treatment: 'yes' } as const;
    expect(step(inTreatment, 'three-months').why).toContain('Being in treatment can lift this limit');
    expect(step(caseOne, 'three-months').why).not.toContain('treatment');
  });

  it('ties the Social Security step to the ID that needs the same number', () => {
    expect(step({ ...caseOne, ssnKnown: false }, 'ask-ssn').alsoUnlocks).toContain('Virginia ID');
  });

  it('tells someone in treatment to do the interview with staff', () => {
    const inTreatment = { ...caseOne, staying: 'program', treatment: 'yes' } as const;
    expect(step(inTreatment, 'interview').todo?.[0]).toContain('staff');
    expect(step(caseOne, 'interview').todo?.join(' ')).not.toContain('staff');
  });

  it('says what each step unlocks, and never that Medicaid unlocks food', () => {
    const html = renderToStaticMarkup(
      createElement(FoodRoute, { result: foodResultFor(caseOne, TODAY) })
    );
    const unlocks = Object.fromEntries(
      html
        .split('<h3')
        .slice(1)
        .map(part => part.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
        .map(words => [words.split(' Why ')[0], words.split('Unlocks: ')[1]])
    );
    const of = (title: string) =>
      Object.entries(unlocks).find(([step]) => step.endsWith(title) || step.includes(`. ${title}`))![1].trim();
    expect(of('Apply for SNAP today')).toBe('Do your interview');
    expect(of('Ask for Medicaid')).toBe('Health coverage');
    expect(of('Plan for the three-month limit')).toBe('A plan to keep food after three months');
    expect(html).toContain('Helps later');
  });

  it('lists what to tell the interviewer one item at a time', () => {
    const { tell } = step(caseOne, 'interview');
    expect(tell).toContain('You are pregnant');
    expect(tell!.length).toBeGreaterThan(8);
    for (const item of tell!) expect(item.split(' ').length, item).toBeLessThan(14);
  });

  it('sends someone still inside back here on the day they get out', () => {
    const [only, ...rest] = steps({ citizen: 'yes', staying: 'inside' });
    expect(rest).toEqual([]);
    expect(only.guide.notes.at(-1)).toContain('Come back to this page the day you get out');
  });

  it('sends someone who is not a citizen, or not sure, to legal aid and the state', () => {
    const result = foodResultFor({ citizen: 'no' }, TODAY);
    expect(result).toEqual({ kind: 'legal-aid' });
    const words = renderToStaticMarkup(createElement(FoodRoute, { result }));
    expect(words).toContain('tel:+18665345243');
    expect(words).toContain('dss.virginia.gov/relief/food-assistance/snap/');
    expect(words).not.toContain('Apply for SNAP today');
  });

  it('says when a rule is past its review date', () => {
    const late = foodResultFor(caseOne, '2027-12-31');
    if (late.kind !== 'route') throw new Error('Expected a route.');
    expect(late.steps[0].guide.notes[0]).toMatch(/^Last checked on December 31, 2026/);
  });
});

describe('reading the food form', () => {
  it('reads a full set of answers the schema accepts', () => {
    const parsed = parseFoodAnswers(form(answered));
    expect(parsed).toEqual({ ok: true, answers: caseOne });
    expect(foodAnswersSchema.parse(caseOne)).toEqual(caseOne);
  });

  it('names each question left blank, and only those that apply', () => {
    const errors = (fields: Record<string, string | string[]>) => {
      const parsed = parseFoodAnswers(form(fields));
      return parsed.ok ? [] : Object.keys(parsed.errors);
    };
    expect(errors({})).toEqual(['citizen']);
    expect(errors({ citizen: 'yes' })).toEqual(['staying']);
    expect(errors({ citizen: 'yes', staying: 'program' })).toEqual(['treatment']);
    expect(errors({ citizen: 'yes', staying: 'housed' })).toEqual(['money', 'identity', 'ssn']);
    expect(errors({ citizen: 'yes', staying: 'inside' })).toEqual([]);
    expect(errors({ citizen: 'no' })).toEqual([]);
    expect(errors({ ...answered, identity: ['none', 'prison-form'] })).toEqual(['identity']);
    expect(errors({ ...answered, staying: 'moon' })).toEqual(['staying']);
  });

  it.each([
    ['still inside', { staying: 'inside' }],
    ['in a program that is not treatment', { staying: 'program', treatment: 'unsure' }],
    ['not a citizen', { citizen: 'no' }],
  ])('drops leftover answers about money and papers from someone %s', async (_who, change) => {
    const state = await run({ ...answered, ...change });
    if (state.status !== 'answered') throw new Error('Expected an answer.');
    for (const sent of [state.answers, state.values]) {
      expect(JSON.stringify(sent)).not.toMatch(/under-150|prison-form/);
    }
  });
});

it('does not send back a treatment answer from someone who moved on from it', async () => {
  const state = await run({ ...answered, treatment: 'yes' });
  if (state.status !== 'answered') throw new Error('Expected an answer.');
  expect(state.values.treatment).toBeUndefined();
  const staying = await run({ ...answered, staying: 'program', treatment: 'yes' });
  expect(staying).toMatchObject({ values: { treatment: ['yes'] } });
});

const run = (fields: Record<string, string | string[]>) => buildFoodGuide({ status: 'idle' }, form(fields));

describe('the food guide action', () => {
  it('gives back what the person entered when an answer is missing', async () => {
    const state = await run({ citizen: 'yes', staying: 'housed', money: 'neither' });
    expect(state).toMatchObject({
      status: 'invalid',
      values: { citizen: ['yes'], staying: ['housed'], money: ['neither'] },
    });
  });

  it('logs no answers', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map(level =>
      vi.spyOn(console, level).mockImplementation(() => {})
    );
    await run(answered);
    await run({ citizen: 'yes' });
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });

  it('refuses to run while the guide is hidden', async () => {
    vi.stubEnv('FOOD_GUIDE', '');
    await expect(run(answered)).rejects.toThrow('not found');
    await expect(previewFoodGuide(caseOne)).rejects.toThrow('not found');
  });

  it('opens on its own setting, apart from the ID guide', () => {
    vi.stubEnv('ID_GUIDE', '');
    expect(openGuides()).toEqual(['va-food']);
    vi.stubEnv('ID_GUIDE', 'on');
    expect(openGuides()).toEqual(['va-food', 'va-id']);
    vi.stubEnv('FOOD_GUIDE', '');
    expect(openGuides()).toEqual(['va-id']);
    const unsettled = { ...VIRGINIA_FOOD, confirmations: [] };
    expect(foodGuideVisible({ FOOD_GUIDE: 'on', VERCEL_ENV: 'production' }, unsettled)).toBe(false);
    expect(foodGuideVisible({ FOOD_GUIDE: 'on', VERCEL_ENV: 'production' })).toBe(true);
  });
});
