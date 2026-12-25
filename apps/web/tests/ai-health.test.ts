import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkExtractionModel } from '@/lib/ai-health';
import { DEFAULT_MODEL } from '@/services/ai/Gateway';

const answer = (status: number) => vi.fn().mockResolvedValue(new Response('{}', { status }));
const check = (fetchFn: typeof fetch, model?: string) =>
  checkExtractionModel({ apiKey: 'k', model, fetchFn });

describe('extraction model health', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is ready when Groq serves the model extraction is configured to use', async () => {
    const fetchFn = answer(200);
    expect(await check(fetchFn)).toEqual({ status: 'ready', model: DEFAULT_MODEL });
    expect(fetchFn.mock.calls[0][0]).toBe(`https://api.groq.com/openai/v1/models/${DEFAULT_MODEL}`);
  });

  it('names a retired model, a rejected key, a provider fault and no connection apart', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reason = async (fetchFn: typeof fetch) => (await check(fetchFn)).reason;
    expect(await reason(answer(404))).toBe('model_unavailable');
    expect(await reason(answer(401))).toBe('key_rejected');
    expect(await reason(answer(500))).toBe('provider_error');
    expect(await reason(vi.fn().mockRejectedValue(new Error('x')))).toBe('provider_unreachable');
  });

  it('reports a missing key without calling out', async () => {
    const fetchFn = answer(200);
    expect(await checkExtractionModel({ apiKey: '', fetchFn })).toMatchObject({
      status: 'not_ready',
      reason: 'key_missing',
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
