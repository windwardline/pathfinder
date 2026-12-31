export const SAVE_GUIDE_PATH = '/virginia-id/save';

/** Where sign-in may lead. Only the save page is accepted; anything else goes to the Route. */
export function afterSignIn(next: unknown): string {
  return next === SAVE_GUIDE_PATH ? SAVE_GUIDE_PATH : '/';
}

/** The sign-in page, keeping the destination when it reports a problem. */
export function signInPath(destination: string, error?: string): string {
  const query = new URLSearchParams({
    ...(error ? { error } : {}),
    ...(destination === '/' ? {} : { next: destination }),
  }).toString();
  return query ? `/signin?${query}` : '/signin';
}
