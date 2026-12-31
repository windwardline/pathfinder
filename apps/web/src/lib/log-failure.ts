/**
 * Logs that something failed, never what the person wrote. A database error's
 * message carries the query's values, and a provider's can repeat the document,
 * so only the error's name, its code, and where it happened are kept.
 */
export function logFailure(what: string, error: unknown) {
  const chain = chainOf(error);
  const first = <T,>(read: (value: object) => T | undefined) =>
    chain.map(read).find(value => value !== undefined);
  console.error(
    JSON.stringify({
      failed: what,
      error: error instanceof Error ? error.name : typeof error,
      code: first(codeOf),
      status: first(statusOf),
      causes: chain.slice(1).flatMap(cause => (cause instanceof Error ? cause.name : [])),
      at: (error instanceof Error ? error.stack : undefined)
        ?.split('\n')
        .filter(line => /^\s+at .+:\d+:\d+\)?$/.test(line))
        .slice(0, 6)
        .map(line => line.trim()),
    })
  );
}

/** The error and what caused it. Auth.js keeps the original as `cause.err`. */
function chainOf(error: unknown): object[] {
  const chain: object[] = [];
  let next = error;
  while (next && typeof next === 'object' && chain.length < 6) {
    chain.push(next);
    const { cause } = next as { cause?: { err?: unknown } };
    next = cause?.err ?? cause;
  }
  return chain;
}

/** Only a short plain word counts as a code, so a sentence never gets through. */
function codeOf(value: object): string | undefined {
  const { code } = value as { code?: unknown };
  return typeof code === 'string' && /^\w{1,40}$/.test(code) ? code : undefined;
}

function statusOf(value: object): number | undefined {
  const { status } = value as { status?: unknown };
  return typeof status === 'number' ? status : undefined;
}
