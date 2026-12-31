import { GUIDES } from './guide/guides';

/** Where sign-in may lead. Only a guide's save page is accepted; anything else goes to the Route. */
export function afterSignIn(next: unknown): string {
  return Object.values(GUIDES).find(guide => guide.savePath === next)?.savePath ?? '/';
}

/** The sign-in page, keeping the destination when it reports a problem. */
export function signInPath(destination: string, error?: string): string {
  const query = new URLSearchParams({
    ...(error ? { error } : {}),
    ...(destination === '/' ? {} : { next: destination }),
  }).toString();
  return query ? `/signin?${query}` : '/signin';
}
