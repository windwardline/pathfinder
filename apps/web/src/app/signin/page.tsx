import { auth, signIn } from '@/auth';
import { redirect } from 'next/navigation';
import { Compass } from 'lucide-react';
import { TopoBackdrop } from '@/components/TopoBackdrop';
import { cookies } from 'next/headers';
import { RETURN_COOKIE, savedRouteName, signInDestination, signInPath } from '@/lib/after-sign-in';
import { exampleRoute } from '@/lib/example-route';
import { checkRateLimit } from '@/lib/rate-limit';
import { signinBlockRedirect } from '@/lib/suppression';
import Link from 'next/link';

const NOT_DISCLOSED =
  'Your Route is not disclosed to employers, service organizations, or public agencies.';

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

  const first = exampleRoute()[0];
  return (
    <div className="flex min-h-dvh flex-col bg-paper lg:flex-row">
      <div className="relative flex flex-col overflow-hidden bg-panel px-6 py-4 text-panel-ink lg:w-1/2 lg:justify-between lg:px-14 lg:py-14">
        <TopoBackdrop className="pointer-events-none absolute inset-0 hidden h-full w-full text-panel-ink lg:block" />
        <Link href="/" className="relative flex min-h-11 w-fit items-center gap-2.5">
          <Compass className="h-5 w-5" aria-hidden="true" />
          <span className="font-serif text-xl lg:text-2xl">Pathfinder</span>
        </Link>

        <div className="relative hidden lg:block">
          <h1 className="max-w-md font-serif text-[2.4rem] leading-tight">
            Your reentry route: what comes next, why it comes next, and what it unlocks.
          </h1>
          <figure className="mt-10 max-w-md">
            <div className="rounded-xl bg-surface px-6 py-5 text-ink">
              <p className="font-serif text-xl leading-snug">{first.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{first.explanation}</p>
            </div>
            <figcaption className="mt-3 text-sm text-panel-ink/85">
              The first step on a made-up person’s route.
            </figcaption>
          </figure>
        </div>

        <p className="relative hidden text-[13px] text-panel-ink/85 lg:block">{NOT_DISCLOSED}</p>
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
          <p className="text-center text-[13px] leading-relaxed text-ink-soft lg:hidden">
            {NOT_DISCLOSED}
          </p>
        </div>
      </div>
    </div>
  );
}
