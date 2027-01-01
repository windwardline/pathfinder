import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { VERIFICATION_CALLBACK_PATH, parseVerificationCallback } from '@/lib/magic-link';

export const metadata: Metadata = {
  title: 'Continue signing in',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const callback = parseVerificationCallback(callbackUrl);

  return (
    <PublicFrame account={false}>
      <div className="max-w-md">
        <h1 className="font-serif text-[1.75rem] leading-tight sm:text-4xl">Continue signing in</h1>
        {callback ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Press the button to finish. This extra step keeps email scanners from using your link
              before you do.
            </p>
            {/* A plain GET form, deliberately: the browser itself must make this
                request. A server action would have Next.js resolve the redirect
                internally, so the session cookie Auth.js sets would never leave
                the server while the single-use token was spent regardless. */}
            <form method="GET" action={VERIFICATION_CALLBACK_PATH} className="mt-7">
              <input type="hidden" name="callbackUrl" value={callback.callbackUrl} />
              <input type="hidden" name="token" value={callback.token} />
              <input type="hidden" name="email" value={callback.email} />
              <button
                type="submit"
                className="min-h-11 w-full rounded-lg bg-spruce px-5 py-3 text-sm font-medium text-paper transition-opacity hover:opacity-90"
              >
                Continue to Pathfinder
              </button>
            </form>
          </>
        ) : (
          <>
            <p role="alert" className="mt-3 text-sm leading-relaxed text-brick">
              This sign-in link is incomplete or invalid. Request a new link to continue safely.
            </p>
            <Link
              href="/signin"
              className="mt-7 inline-flex min-h-11 items-center rounded-xl bg-spruce px-5 py-3 text-sm font-medium text-paper"
            >
              Request a new link
            </Link>
          </>
        )}
      </div>
    </PublicFrame>
  );
}
