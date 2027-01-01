import type { ReactNode } from 'react';
import Link from 'next/link';
import { DMV_LIST_URL, PHONE, guideText, paperNames } from '@/lib/guide/copy';
import { GUIDES } from '@/lib/guide/guides';
import type { GuideResult, GuideStep } from '@/lib/guide/result';
import { GuideDetails } from './GuideDetails';

/** The answer: a route, an honest "no confirmed way", or where to go instead. */
export function GuideRoute({
  result,
  foodOpen = false,
  relative,
  children,
}: {
  result: GuideResult;
  /** Whether the food guide can be visited. */
  foodOpen?: boolean;
  /** The answer about a relative, if that was asked. */
  relative?: string;
  children?: ReactNode;
}) {
  if (result.kind === 'not-covered') {
    return (
      <div className="text-sm leading-relaxed">
        <p>
          This guide covers people born in the United States. The rules are different for you, and a
          wrong answer here could hurt you. Use DMV’s own list, or call and ask what to bring.
        </p>
        <Contact phone={PHONE.dmv} />
        <p>
          <a
            href={DMV_LIST_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block py-3 text-spruce underline underline-offset-2"
          >
            DMV’s list of papers (PDF)
          </a>
        </p>
      </div>
    );
  }
  if (result.kind === 'no-confirmed-way') {
    return (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          You need a birth certificate first, and we did not find a confirmed way to order one with
          what you have.
        </p>
        {foodOpen && result.two.includes(paperNames['medicaid-card'].name) && (
          <p>
            Start with food and Medicaid. You can apply for both with no ID, and a Medicaid card
            counts as one of two papers that open the way.
            <Link href={GUIDES['va-food'].path} className="block w-fit py-3 text-spruce underline underline-offset-2">
              Get food in Virginia
            </Link>
          </p>
        )}
        <p>Any of these would open the way:</p>
        <div>
          <h3 className="font-medium">One of these</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {result.one.map(name => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-medium">Or two of these</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {result.two.map(name => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        {relative !== 'no' && (
          <p>
            Or a close relative with ID can order it for you: your mother, father, grandparent,
            husband, wife, or an adult brother or sister.
          </p>
        )}
        <p>{guideText.probationOfficer}</p>
        <p>Call and ask what else they accept.</p>
        <Contact phone={PHONE.vdh} />
      </div>
    );
  }
  return (
    <>
      <div className="mb-4 text-sm leading-relaxed">
        <p>{guideText.callFirst}</p>
        <Contact phone={PHONE.dmv} />
      </div>
      <GuideSteps steps={result.steps} finish={() => guideText.stateIdUnlocks} />
      {children}
    </>
  );
}

/** The numbered steps of any guide's route. */
export function GuideSteps({
  steps,
  finish,
}: {
  steps: GuideStep[];
  /** What a step leads to when nothing else in the route waits on it. */
  finish: (stepKey: string) => string;
}) {
  return (
    <>
      <nav aria-label="Your steps" className="guide-overview mb-5">
        <ol className="divide-y divide-hairline border-y border-hairline">
          {steps.map((step, index) => (
            <li key={step.guide.stepKey}>
              <a
                href={`#step-${step.guide.stepKey}`}
                className="flex min-h-11 items-center gap-3 py-2 text-[15px] leading-snug hover:text-spruce"
              >
                <span className="w-4 shrink-0 font-serif text-lg text-spruce">{index + 1}</span>
                <span className="min-w-0 flex-1">{step.title}</span>
                {step.guide.cost && (
                  <span className="shrink-0 text-[13px] text-ink-soft">{step.guide.cost.match(/^\$\d+(?: to \$\d+)?/)?.[0]}</span>
                )}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <ol className="space-y-3">
        {steps.map((step, index) => {
          const unlocks = step.unlocks.length > 0 ? step.unlocks.join(', ') : finish(step.guide.stepKey);
          return (
            <li
              key={step.guide.stepKey}
              id={`step-${step.guide.stepKey}`}
              data-step={step.guide.stepKey}
              className="guide-step scroll-mt-4 rounded-xl border border-hairline bg-surface px-4 py-4 sm:px-6 sm:py-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-serif text-xl leading-snug">
                  {index + 1}. {step.title}
                </h3>
                <span className="flex gap-1.5 text-xs font-medium">
                  {index === 0 && (
                    <span className="rounded-full bg-spruce-soft px-2.5 py-0.5 text-spruce-ink">
                      Do this first
                    </span>
                  )}
                  {step.deadline && (
                    <time
                      dateTime={step.deadline}
                      className="rounded-full bg-amber-soft px-2.5 py-0.5 text-amber"
                    >
                      By {shortDate(step.deadline)}
                    </time>
                  )}
                </span>
              </div>
              <GuideDetails guide={step.guide} />
              <p className="guide-unlocks mt-2.5 text-sm">
                <span className="font-medium text-ink-soft">Unlocks: </span>
                {unlocks}
              </p>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function Contact({
  phone,
}: {
  phone: { label: string; number: string; href: string };
}) {
  return (
    <p className="font-medium">
      {phone.label}:{' '}
      <a href={phone.href} className="inline-block py-3 text-spruce underline underline-offset-2">
        {phone.number}
      </a>
    </p>
  );
}

/** The offices are in Virginia, so the day is always Virginia's. */
function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

export function resultHeading(result: GuideResult): string {
  if (result.kind === 'route') return 'Your route to a Virginia ID';
  if (result.kind === 'no-confirmed-way') return 'We do not have a confirmed way yet';
  return 'This guide does not cover your case';
}

