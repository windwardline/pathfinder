import Link from 'next/link';
import type { GuideAnswers } from '@pathfinder/core';
import { exampleRoute } from '@/lib/example-route';
import { virginiaToday } from '@/lib/guide/answers';
import { resultFor } from '@/lib/guide/result';
import { PublicFrame } from './guide/PublicFrame';

/** Someone with a probation form and nothing else. The guide itself works out the steps. */
const EXAMPLE: GuideAnswers = { papers: ['probation-form', 'ssn-known'], born: 'virginia' };

const LIGHT_BUTTON =
  'mt-5 inline-flex min-h-11 items-center rounded-lg bg-paper px-5 py-2.5 text-sm font-medium text-spruce hover:opacity-90';

/** What a signed-out visitor sees first. While the ID guide is hidden, nothing here mentions it. */
export function PublicHome({ guide }: { guide: boolean }) {
  return (
    <PublicFrame>
      <h1 className="max-w-2xl font-serif text-[1.75rem] leading-tight sm:text-[2.6rem]">
        Home from prison or jail? See what to do first.
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-base">
        Pathfinder builds your reentry route by showing what comes next, why it comes next, and what
        it unlocks.
      </p>
      {guide ? <GuideFirst /> : <RouteFirst />}
    </PublicFrame>
  );
}

function GuideFirst() {
  const example = resultFor(EXAMPLE, virginiaToday());
  return (
    <>
      <Panel id="id-guide" title="Start with your ID">
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-paper/85">
          Jobs, bank accounts, and housing ask for one. Answer up to six questions and get the steps in
          order, with what to bring and what each one costs. It is free, and you do not need an
          account.
        </p>
        <Link href="/virginia-id" className={LIGHT_BUTTON}>
          Get your Virginia ID
        </Link>
      </Panel>

      {example.kind === 'route' && (
        <Example
          title="One person’s route"
          about="They were born in Virginia, know their Social Security number, and have a form from their probation officer."
          steps={example.steps.map(step => ({
            id: step.guide.stepKey,
            title: step.title,
            why: step.guide.why,
          }))}
        />
      )}

      <section aria-labelledby="keep-going" className="mt-10">
        <h2 id="keep-going" className="font-serif text-xl sm:text-2xl">
          Then keep going
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Sign in with your email to save your route and add the rest: court dates, supervision,
          work, housing. When something changes, the order updates and shows you what moved.
        </p>
        <NotShared />
        <Link
          href="/signin"
          className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-hairline bg-surface px-5 py-2.5 text-sm font-medium hover:bg-raised"
        >
          Sign in or start an account
        </Link>
      </section>
    </>
  );
}

function RouteFirst() {
  return (
    <>
      <Panel id="start" title="One thing to do next">
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-paper/85">
          Add what you know: a court date, a job offer, a supervision schedule. You check each one
          before it counts. Then you see what to do first, and why.
        </p>
        <Link href="/signin" className={LIGHT_BUTTON}>
          Start your Route
        </Link>
        <p className="mt-3 text-[13px] leading-relaxed text-paper/85">
          All you need is an email address. There is no password.
        </p>
      </Panel>

      <Example
        title="What a Route looks like"
        about="This is a made-up person who has a birth certificate, a job offer, and a housing application."
        steps={exampleRoute().map(step => ({
          id: step.actionId,
          title: step.title,
          why: step.explanation,
        }))}
      />

      <section aria-labelledby="changes" className="mt-10">
        <h2 id="changes" className="font-serif text-xl sm:text-2xl">
          When something changes
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Finish a step, lose a ride, get a new court date. The order updates and shows you what
          moved and why.
        </p>
        <NotShared />
      </section>
    </>
  );
}

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="mt-8 rounded-2xl bg-spruce px-5 py-6 text-paper sm:px-8 sm:py-8"
    >
      <h2 id={id} className="font-serif text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Example({
  title,
  about,
  steps,
}: {
  title: string;
  about: string;
  steps: { id: string; title: string; why: string }[];
}) {
  return (
    <section aria-labelledby="example" className="mt-10">
      <h2 id="example" className="font-serif text-xl sm:text-2xl">
        {title}
      </h2>
      <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">{about}</p>
      <ol className="mt-4 divide-y divide-hairline rounded-xl border border-hairline bg-surface">
        {steps.map((step, index) => (
          <li key={step.id} className="flex gap-3 px-4 py-3.5 text-sm sm:px-6">
            <span className="font-serif text-lg leading-snug text-spruce">{index + 1}</span>
            <div className="min-w-0">
              <h3 className="font-serif text-lg leading-snug">{step.title}</h3>
              <p className="mt-0.5 leading-relaxed text-ink-soft">{step.why}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function NotShared() {
  return (
    <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
      Your route is not shared with employers, service organizations, or public agencies.
    </p>
  );
}
