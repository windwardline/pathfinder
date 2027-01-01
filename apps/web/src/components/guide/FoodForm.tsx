'use client';

import { FOOD_PAPERS } from '@pathfinder/core/src/rules/food-planner';
import { buildFoodGuide } from '@/app/virginia-food/actions';
import { FOOD_FIELDS, type FoodField } from '@/lib/food/answers';
import { foodPaperNames } from '@/lib/food/copy';
import { pendingFood } from '@/lib/food/pending';
import type { FoodState } from '@/lib/food/result';
import { FoodRoute, foodHeading } from './FoodRoute';
import { GuideShortcuts } from './GuideShortcuts';
import { SaveGuide } from './SaveGuide';
import { Choice, Question, primaryButton, quietButton, useGuideForm } from './form-parts';

export function FoodForm({ signedIn }: { signedIn: boolean }) {
  const {
    state, submit, send, change, pending, values, errors, resultRef, formRef, problemSending, answerBelow, outOfDate,
  } =
    useGuideForm<FoodState>(buildFoodGuide, { status: 'idle' }, FOOD_FIELDS);
  const choice = (
    name: FoodField,
    value: string,
    label: string,
    hint?: string,
    type: 'checkbox' | 'radio' = 'radio'
  ) => (
    <Choice
      key={value}
      {...{ type, name, value, label, hint }}
      checked={values[name]?.includes(value) ?? false}
      invalid={Boolean(errors[name])}
    />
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
        onChange={change}
        className="guide-form food-form space-y-6"
      >
        {answerBelow}
        <Question name="citizen" problem={errors.citizen} legend="Are you a U.S. citizen?">
          {choice('citizen', 'yes', 'Yes')}
          {choice('citizen', 'no', 'No, or not sure')}
        </Question>

        <Question name="staying" problem={errors.staying} legend="Where are you staying?" className="food-staying">
          {choice('staying', 'housed', 'On my own, or with someone')}
          {choice('staying', 'no-address', 'A shelter, a halfway house, or no fixed place')}
          {choice(
            'staying',
            'program',
            'A program or house that gives me most of my meals',
            'More than half of three meals a day. Not a shelter.'
          )}
          {choice('staying', 'inside', 'Still in prison or jail')}
        </Question>

        <Question name="treatment" problem={errors.treatment} legend="Is it a drug or alcohol treatment program?" className="food-treatment">
          <p className="no-js-only mb-1 text-sm text-ink-soft">
            Skip this unless a program gives you most of your meals.
          </p>
          {choice('treatment', 'yes', 'Yes')}
          {choice('treatment', 'no', 'No')}
          {choice('treatment', 'unsure', 'Not sure')}
        </Question>

        <Question name="money" problem={errors.money} legend="Which is true this month?" className="food-applicant">
          <p className="no-js-only mb-1 text-sm text-ink-soft">
            Skip this and the rest if you are still in prison or jail.
          </p>
          {choice(
            'money',
            'under-150',
            'Less than $150 coming in, and $100 or less on hand',
            'Count cash and money in the bank.'
          )}
          {choice('money', 'rent-over', 'Rent and utilities cost more than all the money I have')}
          {choice('money', 'neither', 'Neither of these')}
          {choice('money', 'unsure', 'Not sure')}
        </Question>

        <Question name="identity" problem={errors.identity} legend="Which of these do you have?" className="food-applicant">
          <p className="mb-1 text-sm text-ink-soft">
            You can apply without any of them. They help at the interview.
          </p>
          <div className="grid sm:grid-cols-2">
            {FOOD_PAPERS.map(paper =>
              choice('identity', paper, foodPaperNames[paper], undefined, 'checkbox')
            )}
            {choice('identity', 'none', 'None of these', undefined, 'checkbox')}
          </div>
        </Question>

        <Question name="ssn" problem={errors.ssn} legend="Do you know your Social Security number?" className="food-applicant">
          <p className="mb-1 text-sm text-ink-soft">Do not tell us the number.</p>
          {choice('ssn', 'yes', 'Yes, all nine digits')}
          {choice('ssn', 'no', 'No')}
        </Question>

        <button type="submit" disabled={pending} className={`food-submit ${primaryButton} w-full sm:w-auto`}>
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
            {foodHeading(state.result)}
          </h2>
          {outOfDate}
          {state.result.kind === 'route' && <GuideShortcuts />}
          <div className="mt-3">
            <FoodRoute result={state.result}>
              <div className="guide-actions mt-5 space-y-4">
                <SaveGuide
                  guide="va-food"
                  signedIn={signedIn}
                  keep={() => pendingFood.store(window.localStorage, state.answers, Date.now())}
                />
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`needs-js ${quietButton}`}
                >
                  Print
                </button>
              </div>
            </FoodRoute>
          </div>
        </section>
      )}
    </>
  );
}
