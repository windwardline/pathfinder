import { extractionModel } from '@/services/ai/Gateway';
import { logFailure } from '@/lib/log-failure';

export type ExtractionModelHealth = {
  status: 'ready' | 'not_ready';
  model: string;
  reason?:
    | 'key_missing'
    | 'key_rejected'
    | 'model_unavailable'
    | 'provider_error'
    | 'provider_unreachable';
};

/**
 * Whether Groq still serves the model extraction is configured to use. This is
 * kept out of /api/health on purpose: extraction is optional, and a provider
 * fault must not read as Pathfinder being down. A lookup spends no tokens.
 */
export async function checkExtractionModel(
  deps: { apiKey?: string; model?: string; fetchFn?: typeof fetch } = {}
): Promise<ExtractionModelHealth> {
  const apiKey = deps.apiKey ?? process.env.GROQ_API_KEY;
  const model = deps.model ?? extractionModel();
  const notReady = (reason: ExtractionModelHealth['reason']): ExtractionModelHealth => ({
    status: 'not_ready',
    model,
    reason,
  });
  if (!apiKey) return notReady('key_missing');

  try {
    const response = await (deps.fetchFn ?? fetch)(
      `https://api.groq.com/openai/v1/models/${model}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(8_000),
        cache: 'no-store',
      }
    );
    if (response.ok) return { status: 'ready', model };
    console.error(`Extraction model lookup answered ${response.status} for ${model}`);
    if (response.status === 404) return notReady('model_unavailable');
    if (response.status === 401 || response.status === 403) return notReady('key_rejected');
    return notReady('provider_error');
  } catch (error) {
    logFailure('Extraction model lookup', error);
    return notReady('provider_unreachable');
  }
}
