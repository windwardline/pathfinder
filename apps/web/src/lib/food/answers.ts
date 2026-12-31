import type { FoodAnswers, FoodApplicant, FoodPaper } from '@pathfinder/core';
import { FOOD_PAPERS } from '@pathfinder/core/src/rules/food-planner';

export const FOOD_FIELDS = ['citizen', 'staying', 'treatment', 'money', 'identity', 'ssn'] as const;
export type FoodField = (typeof FOOD_FIELDS)[number];
export type FoodErrors = Partial<Record<FoodField, string>>;

const MONEY: readonly FoodApplicant['money'][] = ['under-150', 'rent-over', 'neither', 'unsure'];

/**
 * Reads only the questions that apply. A hidden question can still send an
 * answer someone gave before changing their mind, and that answer is dropped.
 */
export function parseFoodAnswers(
  form: FormData
): { ok: true; answers: FoodAnswers } | { ok: false; errors: FoodErrors } {
  const text = (name: FoodField) => String(form.get(name) ?? '');
  const fail = (errors: FoodErrors) => ({ ok: false as const, errors });

  const citizen = text('citizen');
  if (citizen === 'no') return { ok: true, answers: { citizen } };
  if (citizen !== 'yes') return fail({ citizen: 'Choose one.' });

  const staying = text('staying');
  if (staying === 'inside') return { ok: true, answers: { citizen, staying } };
  if (staying !== 'housed' && staying !== 'no-address' && staying !== 'program') {
    return fail({ staying: 'Choose where you are staying.' });
  }
  const treatment = text('treatment');
  if (staying === 'program' && treatment !== 'yes') {
    if (treatment !== 'no' && treatment !== 'unsure') return fail({ treatment: 'Choose one.' });
    return { ok: true, answers: { citizen, staying, treatment: 'no' } };
  }

  const errors: FoodErrors = {};
  const money = MONEY.find(choice => choice === text('money'));
  if (!money) errors.money = 'Choose the closest one. “Not sure” is fine.';

  const ticked = form.getAll('identity').map(String);
  const identity = ticked.filter((item): item is FoodPaper =>
    (FOOD_PAPERS as readonly string[]).includes(item)
  );
  if (ticked.length === 0) {
    errors.identity = 'Tick what you have, or tick “None of these”.';
  } else if (ticked.includes('none') && ticked.length > 1) {
    errors.identity = 'You ticked “None of these” and a paper. Which is right?';
  } else if (!ticked.includes('none') && identity.length !== ticked.length) {
    errors.identity = 'Tick papers from this list.';
  }
  const ssn = text('ssn');
  if (ssn !== 'yes' && ssn !== 'no') errors.ssn = 'Choose yes or no.';
  if (!money || Object.keys(errors).length > 0) return fail(errors);

  const rest = { money, identity: [...new Set(identity)], ssnKnown: ssn === 'yes' };
  return {
    ok: true,
    answers:
      staying === 'program'
        ? { citizen, staying, treatment: 'yes', ...rest }
        : { citizen, staying, ...rest },
  };
}
