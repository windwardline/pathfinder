import { GUIDES } from './guide/guides';

/** Where sign-in may lead. Only a guide's save page is accepted; anything else goes to the Route. */
export function afterSignIn(next: unknown): string {
  return Object.values(GUIDES).find(guide => guide.savePath === next)?.savePath ?? '/';
}

/** Holds the route being saved, so a spent or failed link does not lose it. */
export const RETURN_COOKIE = 'pf-return';

/** The address says where to go. After a failure Auth.js drops it, so the cookie does. */
export function signInDestination({
  error,
  next,
  kept,
}: {
  error?: string;
  next?: unknown;
  kept?: string;
}): string {
  return afterSignIn(next ?? (error ? kept : undefined));
}

/** The route a destination saves, as in "food route". */
export const savedRouteName = (destination: string): string | undefined =>
  Object.values(GUIDES).find(guide => guide.savePath === destination)?.route;

/** The sign-in page, keeping the destination when it reports a problem. */
export function signInPath(destination: string, error?: string): string {
  const query = new URLSearchParams({
    ...(error ? { error } : {}),
    ...(destination === '/' ? {} : { next: destination }),
  }).toString();
  return query ? `/signin?${query}` : '/signin';
}
