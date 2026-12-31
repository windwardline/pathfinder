import { changeActionStatus } from '@/lib/action-status';

/** Marks an Action complete. */
export function POST(request: Request) {
  return changeActionStatus(request, 'complete');
}
