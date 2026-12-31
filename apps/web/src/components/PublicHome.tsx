import Link from 'next/link';
import type { GuideAnswers } from '@pathfinder/core';
import { virginiaToday } from '@/lib/guide/answers';
import { resultFor } from '@/lib/guide/result';
import { PublicFrame } from './guide/PublicFrame';

/** Someone with a probation form and nothing else. The guide itself works out the steps. */
const EXAMPLE: GuideAnswers = { papers: ['probation-form', 'ssn-known'], born: 'virginia' };

/** What a signed-out visitor sees first. */
export function PublicHome() {
  const example = resultFor(EXAMPLE, virginiaToday());
  return (
    <PublicFrame>
      <h1 className="max-w-2xl font-serif text-[1.75rem] leading-tight sm:text-[2.6rem]">
        Home from prison or jail? See what to do first.
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-base">
        Pathfinder builds your reentry route by showing what comes next, why it comes next, and what
        it unlocks.
      </p>

      <section
        aria-labelledby="id-guide"
        className="mt-8 rounded-2xl bg-spruce px-5 py-6 text-paper sm:px-8 sm:py-8"
      >
        <h2 id="id-guide" className="font-serif text-2xl">
          Start with your ID
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-paper/85">
          Jobs, bank accounts, and housing ask for one. Answer up to six questions and get the steps in
          order, with what to bring and what each one costs. It is free, and you do not need an
          account.
        </p>
        <Link
          href="/virginia-id"
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-paper px-5 py-2.5 text-sm font-medium text-spruce hover:opacity-90"
        >
          Get your Virginia ID
        </Link>
      </section>

      {example.kind === 'route' && (
        <section aria-labelledby="example" className="mt-10">
          <h2 id="example" className="font-serif text-xl sm:text-2xl">
            One person’s route
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            They were born in Virginia, know their Social Security number, and have a form from their
            probation officer.
          </p>
          <ol className="mt-4 divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {example.steps.map((step, index) => (
              <li key={step.guide.stepKey} className="flex gap-3 px-4 py-3.5 text-sm sm:px-6">
                <span className="font-serif text-lg leading-snug text-spruce">{index + 1}</span>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg leading-snug">{step.title}</h3>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">{step.guide.why}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="keep-going" className="mt-10">
        <h2 id="keep-going" className="font-serif text-xl sm:text-2xl">
          Then keep going
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Sign in with your email to save your route and add the rest: court dates, supervision,
          work, housing. When something changes, the order updates and shows you what moved.
        </p>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
          Your route is not shared with employers, service organizations, or public agencies.
        </p>
        <Link
          href="/signin"
          className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-hairline bg-surface px-5 py-2.5 text-sm font-medium hover:bg-raised"
        >
          Sign in or start an account
        </Link>
      </section>
    </PublicFrame>
  );
}
