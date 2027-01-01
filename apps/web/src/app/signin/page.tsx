import { auth, signIn } from '@/auth';
import { redirect } from 'next/navigation';
import { Compass } from 'lucide-react';
import { TopoBackdrop } from '@/components/TopoBackdrop';
import { cookies } from 'next/headers';
import { RETURN_COOKIE, savedRouteName, signInDestination, signInPath } from '@/lib/after-sign-in';
import { checkRateLimit } from '@/lib/rate-limit';
import { signinBlockRedirect } from '@/lib/suppression';
import Link from 'next/link';

export const metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string | string[]; deleted?: string }>;
}) {
  const [session, { error, next, deleted }] = await Promise.all([auth(), searchParams]);
  const kept = (await cookies()).get(RETURN_COOKIE)?.value;
  const destination = signInDestination({ error, next, kept });
  const saving = savedRouteName(destination);
  if (session?.user) {
    redirect(destination);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper lg:flex-row">
      {/* Brand panel */}
      <div className="relative flex flex-col justify-between overflow-hidden border-b border-hairline bg-spruce px-6 py-5 text-paper lg:w-1/2 lg:border-b-0 lg:border-r lg:px-14 lg:py-14">
        <TopoBackdrop className="pointer-events-none absolute inset-0 h-full w-full text-paper" />
        <div className="relative flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-paper/40"
          >
            <Compass className="h-4.5 w-4.5" />
          </span>
          <span className="font-serif text-2xl tracking-tight">Pathfinder</span>
        </div>

        <div className="relative mt-5 lg:mt-0">
          <h1 className="max-w-md font-serif text-xl leading-snug lg:text-[2.6rem] lg:leading-tight">
            Your reentry route: what comes next, why it comes next, and what it unlocks.
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-paper/85 lg:mt-5">
            For people home from prison or jail.
          </p>
          <ul className="mt-8 hidden max-w-md space-y-3 text-sm leading-relaxed text-paper/85 lg:block">
            <li>One thing to do next, not a list of everything.</li>
            <li>Each step says why it comes next.</li>
            <li>When something changes, your Route updates and shows you what moved.</li>
          </ul>
        </div>

        <p className="relative mt-3 text-[13px] text-paper/80 lg:mt-0">
          Your Route is not disclosed to employers, service organizations, or public agencies.
        </p>
      </div>

      {/* Sign-in form */}
      <div className="flex flex-1 items-start justify-center px-6 py-8 lg:items-center lg:py-16 lg:px-14">
        <div className="w-full max-w-sm">
          <h2 className="font-serif text-2xl tracking-tight">Sign in</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {saving
              ? `Enter your email to save your ${saving}. We’ll send you a sign-in link. No password to remember.`
              : 'Enter your email and we’ll send you a sign-in link. No password to remember.'}
          </p>
          {saving && (
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Your answers are only in this browser, so open the link here too.
            </p>
          )}

          {deleted === '1' && !error && (
            <p role="status" className="mt-4 rounded-lg bg-raised px-4 py-3 text-sm">
              Your account and everything in it was deleted.
            </p>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-brick-soft px-4 py-3 text-sm text-brick">
              {error === 'Verification'
                ? 'That sign-in link has expired or was already used. Request a new one below.'
                : error === 'RateLimit'
                  ? 'Too many sign-in links were requested. Please wait a few minutes and try again.'
                : error === 'Undeliverable'
                  ? 'We cannot deliver mail to that address. An earlier message to it bounced or was marked as spam. Check the spelling, or use a different address.'
                : 'Sign-in did not work. Please try again.'}
            </p>
          )}

          <form
            action={async (formData: FormData) => {
              'use server';
              const email = String(formData.get('email') ?? '').trim().toLowerCase();
              if (!(await checkRateLimit(`signin:${email}`, 5, 15 * 60_000))) {
                redirect(signInPath(destination, 'RateLimit'));
              }
              // This is where suppression is ENFORCED, because it runs before
              // Auth.js is involved. Two reasons it cannot be enforced in the
              // send: @auth/core reports a rejection raised there as unhandled
              // (Node ends the process for that), and it collapses whatever is
              // thrown into a generic EmailSignin, which would tell someone
              // whose address can never work to simply try again.
              const blocked = await signinBlockRedirect(process.env.RESEND_API_KEY, email);
              if (blocked) {
                redirect(signInPath(destination, 'Undeliverable'));
              }
              const jar = await cookies();
              if (destination === '/') jar.delete(RETURN_COOKIE);
              else {
                jar.set(RETURN_COOKIE, destination, {
                  httpOnly: true,
                  sameSite: 'lax',
                  secure: process.env.VERCEL === '1',
                  path: '/signin',
                  maxAge: 24 * 60 * 60,
                });
              }
              await signIn('resend', {
                email,
                redirectTo: destination,
              });
            }}
            className="mt-6"
          >
            <label htmlFor="email" className="block text-sm font-medium">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-2 w-full rounded-xl border border-hairline bg-surface px-4 py-3 text-base sm:text-sm placeholder:text-ink-faint focus:border-spruce"
            />
            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-spruce px-5 py-3 text-sm font-medium text-paper transition-opacity hover:opacity-90"
            >
              Email me a sign-in link
            </button>
          </form>
          <p className="mt-5 text-center text-[13px] leading-relaxed text-ink-faint">
            <Link href="/privacy" className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2">
              How Pathfinder handles your information
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
