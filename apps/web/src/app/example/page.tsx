import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { MoveFocus } from '@/components/MoveFocus';
import { playExample, readEvents, type ExampleEvent } from '@/lib/example-route';
import { hasSessionCookie } from '@/lib/session-cookie';
import { SITE_ORIGIN } from '@/lib/site';

export const metadata: Metadata = {
  title: 'See a route change',
  description:
    'A made-up person’s reentry route. Finish a step or take away their ride, and see what comes next and why.',
  alternates: { canonical: `${SITE_ORIGIN}/example` },
};

const LAST_CHANGE: Record<string, string> = {
  ride: 'Their ride to work fell through',
  deadline: 'The housing office wants the application in two days',
};

const QUIET =
  'inline-flex min-h-11 items-center rounded-lg border border-hairline bg-surface px-4 py-2 text-sm font-medium hover:bg-raised';

/** The address holds what has happened, so every change is a link and nothing is stored. */
const address = (events: ExampleEvent[]) =>
  events.length === 0 ? '/example' : `/example?${new URLSearchParams(events.map(event => ['e', event]))}`;

/** A route anyone can change. The same engine that orders a real one works out each answer. */
export default async function ExamplePage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string | string[] }>;
}) {
  const signedIn = hasSessionCookie((await cookies()).getAll());
  const { events, open, done, changed } = playExample(readEvents((await searchParams).e));
  const last = events.at(-1);
  const jobOpen = open.some(step => step.actionId === 'employment-onboarding');
  const housingOpen = open.some(step => step.actionId === 'housing-application');
  const ride = jobOpen && !events.includes('ride');
  const deadline = housingOpen && !events.includes('deadline');

  return (
    <PublicFrame signedIn={signedIn} wide>
      <MoveFocus change={events.join()} to={changed ? 'what-changed' : 'route'} />
      <h1 className="font-serif text-[1.75rem] leading-tight sm:text-4xl">See a route change</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
        This is a made-up person with a job offer and a housing application. Finish a step for them,
        or change what happens. The route works out what comes next.
      </p>

      <div className="mt-6 gap-10 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="order-last mb-6 lg:mb-0">
          {(ride || deadline) && (
            <section aria-labelledby="happens">
              <h2 id="happens" className="font-serif text-xl">
                Change what happens
              </h2>
              <div className="mt-3 flex flex-col items-start gap-2">
                {ride && (
                  <Link href={address([...events, 'ride'])} scroll={false} className={QUIET}>
                    Their ride to work falls through
                  </Link>
                )}
                {deadline && (
                  <Link href={address([...events, 'deadline'])} scroll={false} className={QUIET}>
                    Housing wants the form in two days
                  </Link>
                )}
              </div>
            </section>
          )}
          <section
            id="what-changed"
            tabIndex={-1}
            aria-label="What changed"
            className={changed ? 'mt-5 rounded-xl bg-spruce-soft px-4 py-4 text-sm leading-relaxed sm:px-5' : undefined}
          >
            {changed && (
              <>
                <h2 className="font-serif text-lg leading-snug text-spruce-ink">
                  {(last && LAST_CHANGE[last]) ?? changed.title}
                </h2>
                <dl className="mt-2 space-y-1.5">
                  {changed.rows.map(row => (
                    <div key={row.label}>
                      <dt className="inline font-medium">{row.label}: </dt>
                      <dd className="inline">{row.text}</dd>
                    </div>
                  ))}
                  {changed.rows.length === 0 && open.length > 0 && <p>The order stays the same.</p>}
                </dl>
              </>
            )}
          </section>
          {events.length > 0 && (
            <p className="mt-1 flex gap-5 text-sm">
              <Link
                href={address(events.slice(0, -1))}
                scroll={false}
                className="inline-block py-3 text-spruce underline underline-offset-2"
              >
                Undo
              </Link>
              <Link
                href="/example"
                scroll={false}
                className="inline-block py-3 text-spruce underline underline-offset-2"
              >
                Start over
              </Link>
            </p>
          )}
        </div>

        <section aria-labelledby="route">
          <h2 id="route" tabIndex={-1} className="font-serif text-xl">
            {open.length > 0 ? 'Their route now' : 'Every step is done'}
          </h2>
          <ol className="mt-3 divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {open.map((step, index) => {
              const waiting = step.status === 'BLOCKED';
              return (
                <li key={step.actionId} className="flex gap-3 px-4 py-3.5 text-sm sm:px-6">
                  <span className={`font-serif text-lg leading-snug ${waiting ? 'text-ink-faint' : 'text-spruce'}`}>
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className={`font-serif text-lg leading-snug ${waiting ? 'text-ink-soft' : ''}`}>
                      {step.title}
                    </h3>
                    <p className="mt-0.5 leading-relaxed text-ink-soft">
                      {waiting ? `Waiting on: ${step.blockedBy.join(', ')}` : step.explanation}
                    </p>
                    {step.deadline && <p className="mt-0.5 font-medium">Due in two days</p>}
                    {!waiting && (
                      <Link
                        href={address([...events, step.actionId])}
                        scroll={false}
                        aria-label={`They did this: ${step.title}`}
                        className="-mb-2 inline-block py-3 font-medium text-spruce underline underline-offset-2"
                      >
                        They did this
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {done.length > 0 && (
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Done: {done.join(', ')}.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="own" className="mt-10 border-t border-hairline pt-6">
        <h2 id="own" className="font-serif text-xl">
          {signedIn ? 'Back to yours' : 'Start your own'}
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Add a court date, a job offer, or a supervision schedule. You check each one before it
          counts.
        </p>
        <Link href={signedIn ? '/' : '/signin'} className={`${QUIET} mt-3`}>
          {signedIn ? 'Go to your Route' : 'Sign in or start an account'}
        </Link>
      </section>
    </PublicFrame>
  );
}
