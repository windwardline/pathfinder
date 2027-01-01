import { z } from 'zod';
import { apiError, correlationId } from '@/lib/api-response';
import { forwardFactTransition, requestBody } from '../transition';
import { refuseCrossSite } from '@/lib/same-origin';

const schema = z.object({
  reason_code: z.string().trim().min(1).max(80),
  reason_note: z.string().trim().max(500).optional(),
  idempotency_key: z.string().trim().min(1).max(200),
});

export async function POST(request: Request, context: { params: Promise<{ factId: string }> }) {
  const refused = refuseCrossSite(request);
  if (refused) return refused;
  const parsed = schema.safeParse(await requestBody(request));
  if (!parsed.success) {
    return apiError({ status: 400, code: 'INVALID_REQUEST', message: 'Invalid rejection request', details: parsed.error.flatten().fieldErrors, correlationId: correlationId(request) });
  }
  return forwardFactTransition(request, (await context.params).factId, {
    action: 'reject',
    reasonCode: parsed.data.reason_code,
    idempotencyKey: parsed.data.idempotency_key,
  });
}
