/** A stored instant in the reader's own time zone. Call only in the browser. */
export function formatLocalDateTime(iso: string, options: { weekday?: boolean } = {}): string {
  return new Date(iso).toLocaleString(undefined, {
    ...(options.weekday ? { weekday: 'short' as const } : {}),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
