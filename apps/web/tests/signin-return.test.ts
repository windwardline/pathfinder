import { describe, expect, it } from 'vitest';
import { savedRouteName, signInDestination } from '../src/lib/after-sign-in';

describe('where sign-in leads', () => {
  it('remembers the route after a link fails', () => {
    expect(signInDestination({ error: 'Verification', kept: '/virginia-food/save' })).toBe('/virginia-food/save');
  });
  it('uses the remembered route only after a failure', () => {
    expect(signInDestination({ kept: '/virginia-food/save' })).toBe('/');
  });
  it('prefers the address, and trusts neither', () => {
    expect(signInDestination({ error: 'RateLimit', next: '/virginia-id/save', kept: '/virginia-food/save' })).toBe('/virginia-id/save');
    expect(signInDestination({ error: 'Verification', kept: 'https://other.example' })).toBe('/');
  });
  it('names the route being saved', () => {
    expect(savedRouteName('/virginia-food/save')).toBe('food route');
    expect(savedRouteName('/virginia-id/save')).toBe('Virginia ID route');
    expect(savedRouteName('/')).toBeUndefined();
  });
});
