'use server';

import { notFound } from 'next/navigation';
import type { FoodAnswers } from '@pathfinder/core';
import { FOOD_FIELDS, parseFoodAnswers, type FoodField } from '@/lib/food/answers';
import { foodAnswersSchema } from '@/lib/food/answers-schema';
import { foodResultFor, type FoodResult, type FoodState } from '@/lib/food/result';
import { virginiaToday } from '@/lib/guide/answers';
import type { GuideValues } from '@/lib/guide/result';
import { foodGuideVisible } from '@/lib/guide/visibility';

/** The questions that shaped the route. Leftovers from a hidden one are not sent back. */
function asked(answers: FoodAnswers): readonly FoodField[] {
  if (answers.citizen === 'no') return ['citizen'];
  const treatment = answers.staying === 'program';
  if ('money' in answers) return FOOD_FIELDS.filter(field => treatment || field !== 'treatment');
  return treatment ? ['citizen', 'staying', 'treatment'] : ['citizen', 'staying'];
}

function valuesFrom(form: FormData, fields: readonly FoodField[]): GuideValues {
  return Object.fromEntries(fields.map(field => [field, form.getAll(field).map(String)]));
}

/** Works out a route. It reads no session, makes no database call, and logs nothing. */
export async function buildFoodGuide(_previous: FoodState, form: FormData): Promise<FoodState> {
  if (!foodGuideVisible()) notFound();
  const parsed = parseFoodAnswers(form);
  if (!parsed.ok) {
    return { status: 'invalid', errors: parsed.errors, values: valuesFrom(form, FOOD_FIELDS) };
  }
  return {
    status: 'answered',
    answers: parsed.answers,
    values: valuesFrom(form, asked(parsed.answers)),
    result: foodResultFor(parsed.answers, virginiaToday()),
  };
}

/** Shows a kept set of answers again before it is saved. */
export async function previewFoodGuide(answers: FoodAnswers): Promise<FoodResult | null> {
  if (!foodGuideVisible()) notFound();
  const parsed = foodAnswersSchema.safeParse(answers);
  return parsed.success ? foodResultFor(parsed.data, virginiaToday()) : null;
}
