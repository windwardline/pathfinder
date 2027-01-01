import { apiError } from './api-response';

/**
 * Refuses a write that another site's page started. SameSite cookies stop most
 * of these, but every windwardline.com subdomain counts as the same site.
 * A request with neither header did not come from a browser page, so it goes on
 * to the usual sign-in check.
 */
export function refuseCrossSite(request: Request): Response | null {
  if (sameOrigin(request)) return null;
  return apiError({
    status: 403,
    code: 'CROSS_SITE_REQUEST',
    message: 'This request did not come from Pathfinder.',
    request,
  });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin === null) {
    return !['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? '');
  }
  const host = request.headers.get('host') ?? new URL(request.url).host;
  return URL.canParse(origin) && new URL(origin).host === host;
}
