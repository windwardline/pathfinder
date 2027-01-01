import Link from 'next/link';
import { PublicFrame } from '@/components/guide/PublicFrame';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <PublicFrame account={false}>
      <h1 className="font-serif text-3xl">This page is not here</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
        The link may be old, or the address may have a typo.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
      >
        Go to Pathfinder
      </Link>
    </PublicFrame>
  );
}
