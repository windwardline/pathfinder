import { describe, expect, it } from 'vitest';
import { followCorrections } from '../src/lib/fact-references';

const corrections = new Map([
  ['a1', 'a2'],
  ['a2', 'a3'],
  ['b1', 'b2'],
]);
const follow = (key: string, value: Record<string, unknown>) =>
  followCorrections({ key, value }, corrections).value;

describe('followCorrections', () => {
  it('points every kind of link at the latest correction', () => {
    expect(follow('ACTION', { title: 'T', goalId: 'a1' })).toEqual({ title: 'T', goalId: 'a3' });
    expect(follow('DEPENDENCY', { sourceId: 'a1', targetId: 'b1', type: 'BLOCKS' })).toEqual({
      sourceId: 'a3',
      targetId: 'b2',
      type: 'BLOCKS',
    });
    for (const key of ['REQUIREMENT', 'BLOCKER', 'DEADLINE']) {
      expect(follow(key, { targetActionId: 'a2', resolutionActionId: 'b1' })).toEqual({
        targetActionId: 'a3',
        resolutionActionId: 'b2',
      });
    }
    expect(follow('CONSTRAINT', { targetActionIds: ['a1', 'c'] })).toEqual({
      targetActionIds: ['a3', 'c'],
    });
    expect(follow('OBLIGATION', { conflictActionIds: ['b1'], resolutionActionId: 'a1' })).toEqual({
      conflictActionIds: ['b2'],
      resolutionActionId: 'a3',
    });
  });

  it('leaves its input, unlinked text, and malformed values alone', () => {
    const payload = { key: 'ACTION', value: { title: 'a1', goalId: 'a1' } };
    expect(followCorrections(payload, corrections).value.title).toBe('a1');
    expect(payload.value.goalId).toBe('a1');
    expect(followCorrections({ key: 'ACTION', value: null }, corrections).value).toBeNull();
    expect(follow('CONSTRAINT', { targetActionIds: 7 })).toEqual({ targetActionIds: 7 });
  });

  it('stops on a circular correction chain', () => {
    const loop = new Map([['a', 'b'], ['b', 'a']]);
    const value = followCorrections({ key: 'DEADLINE', value: { targetActionId: 'a' } }, loop).value;
    expect(['a', 'b']).toContain(value.targetActionId);
  });
});
