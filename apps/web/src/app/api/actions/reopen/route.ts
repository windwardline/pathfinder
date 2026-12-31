import { changeActionStatus } from '@/lib/action-status';

/** Withdraws a completion, which stays in the Fact's history. */
export function POST(request: Request) {
  return changeActionStatus(request, 'reopen');
}
