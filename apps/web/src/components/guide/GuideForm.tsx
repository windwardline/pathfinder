'use client';

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import type { PaperId } from '@pathfinder/core';
import { buildGuide } from '@/app/virginia-id/actions';
import type { AnswerField } from '@/lib/guide/answers';
import { paperNames, refusalLabel } from '@/lib/guide/copy';
import { storePending } from '@/lib/guide/pending-answers';
import type { GuideState, GuideValues } from '@/lib/guide/result';
import { GuideRoute, resultHeading } from './GuideRoute';
import { SaveGuide } from './SaveGuide';

const PAPERS: PaperId[] = [
  'prison-form',
  'birth-certificate',
  'us-passport',
  'work-school-id',
  'state-id-1yr',
  'state-id-5yr',
  'probation-form',
  'medicaid-card',
  'school-records',
  'dd214',
  'selective-service',
];
const ADDRESS: PaperId[] = [
  'shelter-agreement',
  'lease',
  'utility-bill-2mo',
  'utility-bill-6mo',
  'bank-statement',
  'pay-stub',
  'medical-bill',
  'change-of-address',
  'postmarked-mail',
  'government-letter',
  'business-bill',
];
const ORDER: AnswerField[] = ['papers', 'formIssuedOn', 'releasedOn', 'born', 'ssn', 'address'];

const field =
  'min-h-11 w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-base sm:max-w-56 sm:text-sm';
const primaryButton =
  'min-h-11 rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60';
const quietButton =
  'min-h-11 rounded-lg border border-hairline bg-surface px-4 py-2.5 text-sm font-medium hover:bg-raised disabled:opacity-60';

export function GuideForm() {
  // `submit` carries the form when scripts are off. With scripts on, `send` does,
  // because an error inside a form action would replace the page and every answer.
  const [posted, submit] = useActionState<GuideState, FormData>(buildGuide, { status: 'idle' });
  const [sent, setSent] = useState<GuideState | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [pending, startSending] = useTransition();
  const state = sent ?? posted;
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setUnreachable(false);
    startSending(async () => {
      try {
        setSent(await buildGuide(state, form));
      } catch {
        setUnreachable(true);
      }
    });
  };
  const problemSending = unreachable && (
    <p role="alert" className="mt-3 text-sm font-medium text-brick">
      Pathfinder could not be reached. Your answers are still here. Check your connection and try
      again.
    </p>
  );
  const values: GuideValues = state.status === 'idle' ? {} : state.values;
  const errors = state.status === 'invalid' ? state.errors : {};
  const resultRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Take the reader to the answer, or to the first question that needs one.
  useEffect(() => {
    if (state.status === 'answered') resultRef.current?.focus();
    if (state.status === 'invalid') {
      const first = ORDER.find(name => state.errors[name]);
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }, [state]);

  const has = (name: string, value: string) => values[name]?.includes(value) ?? false;
  const choice = (name: string, value: string, label: string, hint?: string, type = 'checkbox') => (
    <label
      key={value}
      className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-raised"
    >
      <input
        type={type}
        name={name}
        value={value}
        defaultChecked={has(name, value)}
        aria-describedby={errors[name as AnswerField] ? `${name}-error` : undefined}
        className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-spruce"
      />
      <span className="text-sm leading-snug">
        {label}
        {hint && <span className="mt-0.5 block text-[13px] text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
  const paperChoice = (name: string) => (paper: PaperId) =>
    choice(name, paper, paperNames[paper].name, paperNames[paper].hint);
  const problem = (name: AnswerField) =>
    errors[name] && (
      <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm font-medium text-brick">
        {errors[name]}
      </p>
    );
  const dayInput = (name: 'formIssuedOn' | 'releasedOn', label: string) => (
    <div>
      <label htmlFor={name} className="block text-sm">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="date"
        defaultValue={values[name]?.[0]}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        className={`${field} mt-1.5`}
      />
      {problem(name)}
    </div>
  );

  return (
    <>
      <form
        // Remounting applies the returned answers; React resets a form after its action.
        key={JSON.stringify(values)}
        ref={formRef}
        action={submit}
        onSubmit={send}
        noValidate
        className="guide-form space-y-6"
      >
        <Question legend="Which of these do you have?">
          <div className="grid sm:grid-cols-2">
            {PAPERS.map(paperChoice('papers'))}
            {choice('papers', 'none', 'None of these')}
          </div>
          {problem('papers')}
        </Question>

        <Question legend="About your prison release form" className="guide-form-dates">
          <p className="mb-3 text-sm text-ink-soft">Skip this if you do not have the form.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              {dayInput('formIssuedOn', 'Date printed on the form')}
              {choice('formDateUnknown', 'yes', 'I don’t know the date')}
            </div>
            {dayInput('releasedOn', 'Date you were released (leave blank if you don’t know)')}
          </div>
        </Question>

        <Question legend="Where were you born?">
          {choice('born', 'virginia', 'Virginia', undefined, 'radio')}
          {choice('born', 'other-state', 'Another U.S. state or territory', undefined, 'radio')}
          {choice('born', 'outside-us', 'Outside the United States', undefined, 'radio')}
          {problem('born')}
        </Question>

        <Question legend="Do you know your Social Security number?">
          <p className="mb-1 text-sm text-ink-soft">Do not tell us the number.</p>
          {choice('ssn', 'yes', 'Yes, all nine digits', undefined, 'radio')}
          {choice('ssn', 'no', 'No', undefined, 'radio')}
          {problem('ssn')}
        </Question>

        <Question legend="What can show where you live now in Virginia?">
          <p className="mb-1 text-sm text-ink-soft">
            Each must have your name and your current address.
          </p>
          <div className="grid sm:grid-cols-2">
            {ADDRESS.map(paperChoice('address'))}
            {choice('address', 'none', 'None of these')}
          </div>
          {problem('address')}
        </Question>

        <Question
          legend="Can a close relative with ID help you?"
          className="guide-form-relative"
        >
          <p className="mb-1 text-sm text-ink-soft">
            Your mother, father, grandparent, husband, wife, or an adult brother or sister.
          </p>
          {choice('relative', 'yes', 'Yes', undefined, 'radio')}
          {choice('relative', 'no', 'No, or not sure', undefined, 'radio')}
        </Question>

        <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-auto`}>
          {pending ? 'Working…' : 'Show my route'}
        </button>
        {problemSending}
      </form>

      {state.status === 'answered' && (
        <section aria-labelledby="guide-result" className="mt-10 border-t border-hairline pt-8">
          <h2
            id="guide-result"
            ref={resultRef}
            tabIndex={-1}
            className="scroll-mt-4 font-serif text-2xl sm:text-3xl"
          >
            {resultHeading(state.result)}
          </h2>
          {state.refused.length > 0 && (
            <p className="mt-2 text-sm text-ink-soft">
              Without: {state.refused.map(refusalLabel).join('; ')}.
            </p>
          )}
          <div className="mt-5">
            <GuideRoute result={state.result}>
              <div className="guide-actions mt-5 space-y-4">
                {state.result.kind === 'route' && (
                  <SaveGuide
                    guide="va-id"
                    keep={() => storePending(window.localStorage, state.answers, Date.now())}
                  />
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`needs-js ${quietButton}`}
                >
                  Print
                </button>
                {state.result.kind === 'route' && state.result.refusable.length > 0 && (
                  <Refused
                    papers={state.result.refusable}
                    values={values}
                    submit={submit}
                    send={send}
                    pending={pending}
                  />
                )}
              </div>
            </GuideRoute>
          </div>
        </section>
      )}
    </>
  );
}

/** Sends the same answers again without the paper an office refused. */
function Refused({
  papers,
  values,
  submit,
  send,
  pending,
}: {
  papers: PaperId[];
  values: GuideValues;
  submit: (form: FormData) => void;
  send: (event: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
}) {
  return (
    <details className="rounded-xl border border-hairline bg-surface">
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-medium">
        They turned me away
      </summary>
      <form action={submit} onSubmit={send} className="px-4 pb-4">
        {Object.entries(values).flatMap(([name, list]) =>
          list.map(value => <input key={`${name}:${value}`} type="hidden" name={name} value={value} />)
        )}
        <fieldset>
          <legend className="text-sm">What did they not accept?</legend>
          {papers.map((paper, index) => (
            <label key={paper} className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-sm">
              <input
                type="radio"
                name="refused"
                value={paper}
                required
                defaultChecked={index === 0 && papers.length === 1}
                className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-spruce"
              />
              {refusalLabel(paper)}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={pending} className={`${quietButton} mt-2`}>
          Show another way
        </button>
      </form>
    </details>
  );
}

function Question({
  legend,
  className,
  children,
}: {
  legend: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={className}>
      <legend className="guide-question mb-1.5 font-serif text-lg leading-snug">{legend}</legend>
      {children}
    </fieldset>
  );
}
