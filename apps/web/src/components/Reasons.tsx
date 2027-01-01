import { reasonsFor } from '@/lib/reason-codes';

/** What the Route Engine weighed when it placed a step. */
export function Reasons({ codes }: { codes: string[] }) {
  return (
    <details className="text-[13px] text-ink-soft print:hidden">
      <summary className="min-h-11 cursor-pointer py-3">What decided its place</summary>
      <ul className="list-disc space-y-1 pb-2 pl-5 leading-relaxed">
        {reasonsFor(codes).map(reason => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </details>
  );
}
