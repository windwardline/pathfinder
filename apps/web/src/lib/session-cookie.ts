/**
 * Whether this browser carries a sign-in cookie. It picks a link's wording on a
 * public page that must not touch the database. It proves nothing: never use it
 * to decide what someone may see.
 */
export function hasSessionCookie(cookies: Array<{ name: string }>): boolean {
  return cookies.some(({ name }) => /^(__Secure-)?authjs\.session-token$/.test(name));
}
