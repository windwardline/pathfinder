import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@pathfinder/core', async original => ({
  ...(await original<typeof import('@pathfinder/core')>()),
  db: new Proxy(
    {},
    {
      get() {
        throw new Error('The guide must not touch the database.');
      },
    }
  ),
}));

import { VIRGINIA_ID } from '@pathfinder/core';
import { buildGuide } from '../src/app/virginia-id/actions';
import type { GuideState } from '../src/lib/guide/result';

const idle: GuideState = { status: 'idle' };

function form(entries: Array<[string, string]>) {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

type Case = { name: string; entries: Array<[string, string]>; steps: string[] | string };
const cases: Case[] = [
  {
    name: '1',
    entries: [['papers', 'prison-form'], ['formIssuedOn', '2026-12-03'], ['releasedOn', '2026-12-03'], ['born', 'virginia'], ['ssn', 'yes'], ['address', 'shelter-agreement']],
    steps: ['birth-certificate-dmv', 'state-id'],
  },
  {
    name: '2',
    entries: [['papers', 'prison-form'], ['formIssuedOn', '2026-06-01'], ['releasedOn', '2026-06-01'], ['born', 'virginia'], ['ssn', 'yes'], ['address', 'none']],
    steps: ['birth-certificate-dmv', 'gather-address', 'state-id'],
  },
  {
    name: '3',
    entries: [['papers', 'birth-certificate'], ['papers', 'prison-form'], ['formIssuedOn', '2026-12-03'], ['born', 'other-state'], ['ssn', 'yes'], ['address', 'none']],
    steps: ['gather-address', 'state-id'],
  },
  {
    name: '4',
    entries: [['papers', 'medicaid-card'], ['address', 'utility-bill-2mo'], ['born', 'virginia'], ['ssn', 'yes']],
    steps: ['birth-certificate-dmv', 'gather-address', 'state-id'],
  },
  {
    name: '5',
    entries: [['papers', 'none'], ['address', 'none'], ['born', 'virginia'], ['ssn', 'yes'], ['relative', 'yes']],
    steps: ['birth-certificate-relative', 'gather-address', 'state-id'],
  },
  {
    name: '6',
    entries: [['papers', 'none'], ['address', 'none'], ['born', 'virginia'], ['ssn', 'yes'], ['relative', 'no']],
    steps: 'no-confirmed-way',
  },
  {
    name: '7',
    entries: [['papers', 'none'], ['address', 'none'], ['born', 'other-state'], ['ssn', 'yes']],
    steps: ['birth-certificate-other-state', 'gather-address', 'state-id'],
  },
  {
    name: '8',
    entries: [['papers', 'us-passport'], ['address', 'none'], ['born', 'outside-us'], ['ssn', 'yes']],
    steps: 'not-covered',
  },
  {
    name: '9',
    entries: [['papers', 'us-passport'], ['address', 'none'], ['born', 'virginia'], ['ssn', 'yes']],
    steps: ['gather-address', 'state-id'],
  },
  {
    name: '10',
    entries: [['papers', 'prison-form'], ['formIssuedOn', '2026-12-03'], ['born', 'virginia'], ['ssn', 'no'], ['address', 'none']],
    steps: ['birth-certificate-dmv', 'gather-ssn', 'gather-address', 'state-id'],
  },
  {
    name: '11',
    entries: [['papers', 'probation-form'], ['born', 'virginia'], ['ssn', 'yes'], ['address', 'none']],
    steps: ['birth-certificate-dmv', 'gather-address', 'state-id'],
  },
  {
    name: '12',
    entries: [['papers', 'prison-form'], ['formIssuedOn', '2026-09-05'], ['born', 'virginia'], ['ssn', 'yes'], ['address', 'none']],
    steps: ['birth-certificate-dmv', 'gather-address', 'state-id'],
  },
];

async function answer(entries: Array<[string, string]>) {
  const state = await buildGuide(idle, form(entries));
  if (state.status !== 'answered') throw new Error(`Expected an answer, got ${state.status}.`);
  return state;
}

beforeEach(() => {
  vi.stubEnv('ID_GUIDE', 'on');
  vi.useFakeTimers({ now: new Date('2026-12-31T17:00:00Z') });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the guide action', () => {
  it.each(cases)('answers case $name without the database', async ({ entries, steps }) => {
    const { result } = await answer(entries);
    expect(
      result.kind === 'route' ? result.steps.map(step => step.guide.stepKey) : result.kind
    ).toEqual(steps);
  });

  it('tells the reader the day the form stops counting', async () => {
    const { result } = await answer(cases[0].entries);
    if (result.kind !== 'route') throw new Error('Expected a route.');
    // The law counts from release, only a DMV draft from issue: the day is the safe one.
    expect(result.steps[1].guide.why).toBe(
      'Go by April 2, 2027. After that day DMV may not take your prison form as proof of where you live.'
    );
    expect(result.refusable).toEqual(['prison-form', 'shelter-agreement', 'ssn-known']);
  });

  it('asks for one more address proof when the person has one', async () => {
    const { result } = await answer(cases[3].entries);
    if (result.kind !== 'route') throw new Error('Expected a route.');
    expect(result.steps[1].guide.why).toContain('one more');
  });

  it('tells a reader who left the release date blank that the day may be sooner', async () => {
    const { result } = await answer(
      cases[0].entries.filter(([name]) => name !== 'releasedOn')
    );
    if (result.kind !== 'route') throw new Error('Expected a route.');
    expect(result.steps[1].guide.notes?.[0]).toBe(
      'If you were released before the date on your form, go sooner. The law counts 120 days from your release.'
    );
  });

  it('counts a current prison form as one address proof and asks for one more', async () => {
    const { result } = await answer(cases[2].entries);
    if (result.kind !== 'route') throw new Error('Expected a route.');
    expect(result.steps[0].guide.why).toMatch(
      /^DMV asks for two proofs\. Your prison form counts as one through \w+ \d+, 2027, so you need one more\. After that day you need two\.$/
    );
    // The last step names the form, so nobody leaves it at home.
    expect(result.steps.at(-1)!.guide.bring).toContain(
      'Your two proofs of address. Your prison release form can be one.'
    );
  });

  it('links to the list of offices when the person was born in another state', async () => {
    const { result } = await answer([['papers', 'none'], ['address', 'none'], ['born', 'other-state'], ['ssn', 'yes']]);
    if (result.kind !== 'route') throw new Error('Expected a route.');
    expect(result.steps[0].guide.link?.url).toBe('https://www.cdc.gov/nchs/w2w/index.htm');
  });

  it('never offers the prison form as proof of a Social Security number', async () => {
    const { result } = await answer(cases[9].entries);
    if (result.kind !== 'route') throw new Error('Expected a route.');
    const step = result.steps.find(item => item.guide.stepKey === 'gather-ssn')!;
    expect(step.guide.notes.join(' ')).toContain('form SS-5');
    expect(step.guide.bring.join()).not.toMatch(/prison/i);
  });

  it('does not suggest the paper an office just refused', async () => {
    const state = await answer([...cases[0].entries, ['refused', 'prison-form']]);
    if (state.result.kind !== 'no-confirmed-way') throw new Error('Expected no way.');
    expect(state.result.one).not.toContain('Prison release form');
    expect(state.result.one.length).toBeGreaterThan(0);
  });

  // One check for each question no official source settles. A new one needs a new check.
  const unsettled: Record<number, () => Promise<void>> = {
    3: async () => {
      const { result } = await answer(cases[0].entries);
      if (result.kind !== 'route') throw new Error('Expected a route.');
      expect(result.steps.at(-1)!.guide.bring).toContain('Birth certificate');
      expect(
        VIRGINIA_ID.uses.filter(
          use => use.paper === 'prison-form' && use.purpose === 'legal-presence'
        )
      ).toEqual([]);
    },
    4: async () => {
      const { result } = await answer(cases[0].entries);
      if (result.kind !== 'route') throw new Error('Expected a route.');
      expect(result.steps[0].guide.notes?.join(' ')).toContain(
        'Ask if you can apply for your ID on the same visit.'
      );
    },
    6: async () => {
      const { result } = await answer(cases[1].entries);
      if (result.kind !== 'route') throw new Error('Expected a route.');
      expect(result.steps[0].guide.notes?.[0]).toBe(
        'Call first. Your form is over 120 days old.'
      );
    },
  };

  it('relies on no question that official sources leave open', async () => {
    const open = VIRGINIA_ID.confirmations.filter(item => item.settledBy === 'guide');
    expect(open.map(item => String(item.id))).toEqual(Object.keys(unsettled));
    for (const item of open) await unsettled[item.id]();
  });

  it('removes a refused paper and shows what is left', async () => {
    const state = await answer([...cases[0].entries, ['refused', 'prison-form']]);
    expect(state.result.kind).toBe('no-confirmed-way');
    expect(state.values.papers).toEqual(['none']);
    expect(state.refused).toEqual(['prison-form']);
  });

  it('keeps what the person entered when an answer is invalid', async () => {
    const state = await buildGuide(idle, form([['papers', 'dd214'], ['born', 'virginia']]));
    expect(state).toMatchObject({
      status: 'invalid',
      values: { papers: ['dd214'], born: ['virginia'] },
    });
  });

  it('logs no answers', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(method =>
      vi.spyOn(console, method).mockImplementation(() => {})
    );
    await answer(cases[0].entries);
    await buildGuide(idle, form([]));
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it('refuses to run while the guide is hidden', async () => {
    vi.stubEnv('ID_GUIDE', '');
    await expect(buildGuide(idle, form(cases[0].entries))).rejects.toThrow(/404|NOT_FOUND/);
  });
});
