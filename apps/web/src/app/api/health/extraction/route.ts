import { unstable_cache } from 'next/cache';
import { NextResponse } from 'next/server';
import { checkExtractionModel } from '@/lib/ai-health';

export const dynamic = 'force-dynamic';

// One lookup a minute for every caller. The key is fixed and failures are kept
// too, so neither a query string nor an outage turns requests into Groq calls.
const cachedCheck = unstable_cache(() => checkExtractionModel(), ['extraction-model-health'], {
  revalidate: 60,
});

/** Public, non-sensitive check that the extraction model still exists. */
export async function GET() {
  const health = await cachedCheck();
  return NextResponse.json(health, {
    status: health.status === 'ready' ? 200 : 503,
    headers: { 'cache-control': 'no-store' },
  });
}
