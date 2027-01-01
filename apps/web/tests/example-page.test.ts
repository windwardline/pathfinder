import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { playExample, readEvents } from '../src/lib/example-route';

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [] }) }));
import ExamplePage from '../src/app/example/page';

const ONBOARDING = 'Complete employment onboarding at Harbor Light Logistics';
const play = (...events: string[]) => playExample(readEvents(events));
const render = async (e?: string | string[]) =>
  renderToStaticMarkup(await ExamplePage({ searchParams: Promise.resolve({ e }) }));

describe('the example anyone can change', () => {
  it('starts with the ID and nothing changed yet', () => {
    const { open, done, changed } = play();
    expect(open[0].title).toBe('Obtain a state identification card');
    expect(open).toHaveLength(5);
    expect(done).toEqual([]);
    expect(changed).toBeNull();
  });

  it('moves on when a step is finished', () => {
    const { open, done, changed } = play('state-id');
    expect(done).toEqual(['Obtain a state identification card']);
    expect(open[0].title).toBe(ONBOARDING);
    expect(changed?.title).toBe('Done: Obtain a state identification card');
  });

  it('goes round a lost ride, and back once it is fixed', () => {
    const lost = play('state-id', 'ride');
    expect(lost.open[0].title).not.toBe(ONBOARDING);
    expect(lost.open.find(step => step.title === ONBOARDING)?.blockedBy).toEqual(['Find another ride to work']);
    const fixed = play('state-id', 'ride', 'restore-transportation');
    expect(fixed.open.find(step => step.title === ONBOARDING)?.blockedBy).toEqual([]);
  });

  it('says what changed without calling it your Route', () => {
    for (const events of [['state-id', 'ride'], ['state-id', 'deadline'], ['ride'], ['deadline']]) {
      expect(JSON.stringify(play(...events).changed?.rows)).not.toMatch(/your Route|Limit|Deadline changed/);
    }
    expect(play('state-id', 'ride').changed?.rows.map(row => row.label)).toEqual(['Next', 'Became blocked']);
  });

  it('puts a step with a last day first', () => {
    expect(play('state-id', 'deadline').open[0].title).toBe('Submit the housing application at Riverside Commons');
  });

  it('ignores what it does not know, repeats, and steps that are still waiting', () => {
    expect(readEvents(['nope', 'state-id', 'state-id', '__proto__'])).toEqual(['state-id']);
    expect(play('employment-onboarding').done).toEqual([]);
    expect(readEvents(undefined)).toEqual([]);
  });

  it('needs no script: every change is a link', async () => {
    const html = await render();
    expect(html).toContain('href="/example?e=state-id"');
    expect(html).toContain('href="/example?e=ride"');
    expect(html).toContain('made-up person');
    const next = await render(['state-id', 'ride']);
    expect(next).toContain('href="/example?e=state-id&amp;e=ride&amp;e=restore-transportation"');
    expect(next).toContain('Waiting on: Find another ride to work');
    expect(next).toContain('href="/example"');
  });
});
