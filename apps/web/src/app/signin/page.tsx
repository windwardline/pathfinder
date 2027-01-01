import { auth, signIn } from '@/auth';
import { redirect } from 'next/navigation';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { cookies } from 'next/headers';
import { RETURN_COOKIE, savedRouteName, signInDestination, signInPath } from '@/lib/after-sign-in';
import { exampleRoute } from '@/lib/example-route';
import { checkRateLimit } from '@/lib/rate-limit';
import { signinBlockRedirect } from '@/lib/suppression';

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

  const sample = exampleRoute().slice(0, 3);
  return (
    <PublicFrame wide account={false}>
      <div className="gap-16 lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
        <div className="max-w-sm">
          <h1 className="font-serif text-[1.75rem] leading-tight sm:text-4xl">Sign in</h1>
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
              className="mt-2 min-h-11 w-full rounded-lg border border-hairline bg-surface px-3 py-2.5 text-base sm:text-sm placeholder:text-ink-faint focus:border-spruce"
            />
            <button
              type="submit"
              className="mt-4 min-h-11 w-full rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
            >
              Email me a sign-in link
            </button>
          </form>
          <p className="mt-5 text-sm leading-relaxed text-ink-soft">
            Your Route is not shared with employers, service organizations, or public agencies.
          </p>
        </div>

        <section aria-labelledby="sample" className="hidden lg:block">
          <h2 id="sample" className="font-serif text-2xl">
            What comes next, and why
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            The start of a made-up person’s route.
          </p>
          <ol className="mt-4 divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {sample.map((step, index) => (
              <li key={step.actionId} className="flex gap-3 px-6 py-3.5 text-sm">
                <span className="font-serif text-lg leading-snug text-spruce">{index + 1}</span>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg leading-snug">{step.title}</h3>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">{step.explanation}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PublicFrame>
  );
}
