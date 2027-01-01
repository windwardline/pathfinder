import Link from 'next/link';
import type { GuideAnswers, GuideId } from '@pathfinder/core';
import { exampleRoute } from '@/lib/example-route';
import { virginiaToday } from '@/lib/guide/answers';
import { resultFor } from '@/lib/guide/result';
import { PublicFrame } from './guide/PublicFrame';

/** Someone with a probation form and nothing else. The guide itself works out the steps. */
const EXAMPLE: GuideAnswers = { papers: ['probation-form', 'ssn-known'], born: 'virginia' };

const LIGHT_BUTTON =
  'mt-5 inline-flex min-h-11 items-center rounded-lg bg-panel-ink px-5 py-2.5 text-sm font-medium text-[#17594e] hover:opacity-90';

const DARK_BUTTON =
  'inline-flex min-h-11 items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90';

/** What a signed-out visitor sees first. Nothing here mentions a guide that is hidden. */
export function PublicHome({ guides }: { guides: GuideId[] }) {
  return (
    <PublicFrame wide>
      <h1 className="max-w-2xl font-serif text-[1.75rem] leading-tight sm:text-[2.6rem]">
        Home from prison or jail? <span className="sm:block">See what to do first.</span>
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-base">
        Pathfinder builds your reentry route by showing what comes next, why it comes next, and what
        it unlocks.
        {guides.length > 0 &&
          ' Answer a few questions and get the steps in order, with what to bring.'}
      </p>
      {guides.length > 0 ? <GuideFirst guides={guides} /> : <RouteFirst />}
    </PublicFrame>
  );
}

function GuideFirst({ guides }: { guides: GuideId[] }) {
  const food = guides.includes('va-food');
  const id = guides.includes('va-id');
  const example = id ? resultFor(EXAMPLE, virginiaToday()) : null;
  return (
    <>
      <div className="gap-10 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          {food && (
            <Panel id="food-guide" title="Get food">
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-panel-ink/85">
                You can apply for SNAP, or food stamps, the day you get home, with no ID. Answer up to six
                questions and get the steps in order. It is free, and you do not need an account.
              </p>
              <Link href="/virginia-food" className={LIGHT_BUTTON}>
                Get food in Virginia
              </Link>
            </Panel>
          )}

          {food && id && (
            <section
              aria-labelledby="id-guide"
              className="mt-3 rounded-2xl border border-hairline bg-surface px-5 py-6 sm:px-8"
            >
              <h2 id="id-guide" className="font-serif text-2xl">
                Get your Virginia ID
              </h2>
              <p className="mb-5 mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
                Jobs, bank accounts, and housing ask for one. See which papers to get first, what to
                bring, and what each step costs.
              </p>
              <Link href="/virginia-id" className={DARK_BUTTON}>
                Get your ID
              </Link>
            </section>
          )}

          {id && !food && (
            <Panel id="id-guide" title="Start with your ID">
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-panel-ink/85">
                Jobs, bank accounts, and housing ask for one. Answer up to six questions and get the steps in
                order, with what to bring and what each one costs. It is free, and you do not need an
                account.
              </p>
              <Link href="/virginia-id" className={LIGHT_BUTTON}>
                Get your Virginia ID
              </Link>
            </Panel>
          )}
        </div>

        {example?.kind === 'route' && (
          <Example
            title={food ? 'One person’s route to an ID' : 'One person’s route'}
            about="They were born in Virginia, know their Social Security number, and have a form from their probation officer."
            steps={example.steps.map(step => ({
              id: step.guide.stepKey,
              title: step.title,
              why: step.guide.why,
            }))}
          />
        )}
      </div>

      <section aria-labelledby="keep-going" className="mt-10">
        <h2 id="keep-going" className="font-serif text-xl sm:text-2xl">
          Then keep going
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Sign in with your email to save your route and add the rest: court dates, supervision,
          work, housing. When something changes, the order updates and shows you what moved.
        </p>
        <SeeItChange />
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
      <div className="gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <Panel id="start" title="One thing to do next">
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-panel-ink/85">
            Add what you know: a court date, a job offer, a supervision schedule. You check each one
            before it counts. Then you see what to do first, and why.
          </p>
          <Link href="/signin" className={LIGHT_BUTTON}>
            Start your Route
          </Link>
          <p className="mt-3 text-[13px] leading-relaxed text-panel-ink/85">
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
      </div>

      <section aria-labelledby="changes" className="mt-10">
        <h2 id="changes" className="font-serif text-xl sm:text-2xl">
          When something changes
        </h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
          Finish a step, lose a ride, get a new court date. The order updates and shows you what
          moved and why.
        </p>
        <SeeItChange />
        <NotShared />
      </section>
    </>
  );
}

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="mt-8 rounded-2xl bg-panel px-5 py-6 text-panel-ink sm:px-8 sm:py-8"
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
    <section aria-labelledby="example" className="mt-10 lg:mt-8">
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

function SeeItChange() {
  return (
    <Link href="/example" className="inline-block py-3 text-sm text-spruce underline underline-offset-2">
      See a made-up person’s route change
    </Link>
  );
}

function NotShared() {
  return (
    <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
      Your route is not shared with employers, service organizations, or public agencies.
    </p>
  );
}
