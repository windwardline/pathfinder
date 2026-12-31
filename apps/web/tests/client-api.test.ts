import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/lib/client-api';

describe('when a request cannot finish', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['loading', () => api.getRoute()],
    ['exporting', () => api.exportData()],
  ])('says the connection is the problem when %s', async (_, call) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(call()).rejects.toThrow('Check your connection');
  });

  it('says to sign in again when the session has ended', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ error: 'Unauthorized' }, { status: 401 }))
    );
    await expect(api.getRoute()).rejects.toThrow('sign in again');
  });
});
