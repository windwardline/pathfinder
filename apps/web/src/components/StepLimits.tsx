/** Limits such as a curfew. The step can still be done; the reader plans around them. */
export function StepLimits({ limits = [] }: { limits?: string[] }) {
  if (limits.length === 0) return null;
  return (
    <p className="mt-2 max-w-xl text-sm leading-relaxed">
      <span className="font-medium text-ink-soft">Plan around:</span> {limits.join('; ')}
    </p>
  );
}
