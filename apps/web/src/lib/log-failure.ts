/**
 * Logs that something failed, never what the person wrote. A database error's
 * message carries the query's values, and a provider's can repeat the document,
 * so only the error's name, its code, and where it happened are kept.
 */
export function logFailure(what: string, error: unknown) {
  const known = error instanceof Error ? error : null;
  console.error(
    JSON.stringify({
      failed: what,
      error: known?.name ?? typeof error,
      code: codeOf(known) ?? codeOf(causeOf(known)),
      cause: nameOf(causeOf(known)),
      at: known?.stack
        ?.split('\n')
        .filter(line => /^\s+at .+:\d+:\d+\)?$/.test(line))
        .slice(0, 6)
        .map(line => line.trim()),
    })
  );
}

/** Auth.js wraps the original error one level deeper, as `cause.err`. */
function causeOf(error: Error | null): unknown {
  const cause = error?.cause as { err?: unknown } | undefined;
  return cause?.err ?? cause;
}

function nameOf(value: unknown): string | undefined {
  return value instanceof Error ? value.name : undefined;
}

function codeOf(value: unknown): string | number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { code, status } = value as { code?: unknown; status?: unknown };
  if (typeof code === 'string' && /^\w{1,40}$/.test(code)) return code;
  return typeof status === 'number' ? status : undefined;
}
