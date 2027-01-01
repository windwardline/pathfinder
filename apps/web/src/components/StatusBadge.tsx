import { cn } from '@/lib/utils';

const STYLES: Record<string, { label: string; className: string }> = {
  FOCUS: { label: 'Do this next', className: 'bg-spruce-soft text-spruce-ink' },
  UPCOMING: { label: 'Upcoming', className: 'bg-raised text-ink-soft' },
  BLOCKED: { label: 'Waiting', className: 'bg-amber-soft text-amber' },
  COMPLETED: { label: 'Completed', className: 'bg-raised text-ink-faint' },
  PROPOSED: { label: 'Check this', className: 'bg-amber-soft text-amber' },
  CONFIRMED: { label: 'You confirmed this', className: 'bg-spruce-soft text-spruce-ink' },
  REJECTED: { label: 'Rejected', className: 'bg-raised text-ink-faint' },
  SUPERSEDED: { label: 'Replaced', className: 'bg-raised text-ink-faint' },
  EXPIRED: { label: 'No longer current', className: 'bg-raised text-ink-faint' },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const style = STYLES[status] ?? { label: status, className: 'bg-raised text-ink-soft' };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        style.className,
        className
      )}
    >
      {style.label}
    </span>
  );
}
