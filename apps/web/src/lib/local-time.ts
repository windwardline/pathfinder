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

/** A stored instant as a date-and-time field wants it, in the reader's own time zone. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
