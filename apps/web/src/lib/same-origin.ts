import { apiError } from './api-response';

/**
 * Refuses a write that another site's page started. SameSite cookies stop most
 * of these, but every windwardline.com subdomain counts as the same site.
 * Browsers always send Origin with a write; a request without one carries no
 * visitor's cookies by accident, so it goes on to the usual sign-in check.
 */
export function refuseCrossSite(request: Request): Response | null {
  const origin = request.headers.get('origin');
  if (origin === null) return null;
  const host = request.headers.get('host') ?? new URL(request.url).host;
  if (URL.canParse(origin) && new URL(origin).host === host) return null;
  return apiError({
    status: 403,
    code: 'CROSS_SITE_REQUEST',
    message: 'This request did not come from Pathfinder.',
    request,
  });
}
