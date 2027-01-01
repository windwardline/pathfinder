import { Loader2 } from 'lucide-react';

/** A spinner that offers a way out when it lasts. The wait is CSS, so it works with no scripts. */
export function Loading({ label }: { label: string }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-3" role="status" aria-label={label}>
      <Loader2 className="h-6 w-6 animate-spin text-ink-faint" aria-hidden="true" />
      <p className="shows-late text-sm text-ink-soft">
        This is taking a while.{' '}
        <a href="" className="inline-block py-3 text-spruce underline underline-offset-2">
          Reload the page
        </a>
      </p>
    </div>
  );
}
