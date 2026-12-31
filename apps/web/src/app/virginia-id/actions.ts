'use server';

import { notFound } from 'next/navigation';
import type { GuideAnswers } from '@pathfinder/core';
import { parseAnswers, virginiaToday } from '@/lib/guide/answers';
import { guideAnswersSchema } from '@/lib/guide/answers-schema';
import {
  resultFor,
  type GuideResult,
  type GuideState,
  type GuideValues,
} from '@/lib/guide/result';
import { guideVisible } from '@/lib/guide/visibility';

const FIELDS = [
  'papers',
  'formIssuedOn',
  'formDateUnknown',
  'releasedOn',
  'born',
  'ssn',
  'address',
  'relative',
];

function valuesFrom(form: FormData, refused: string[] = []): GuideValues {
  return Object.fromEntries(
    FIELDS.map(field => {
      const given = form.getAll(field).map(String);
      const kept = given.filter(value => !refused.includes(value));
      const emptied = given.length > 0 && kept.length === 0 && ['papers', 'address'].includes(field);
      if (emptied) return [field, ['none']];
      if (field === 'ssn' && refused.includes('ssn-known')) return [field, ['no']];
      if (field === 'relative' && refused.includes('relative-with-id')) return [field, ['no']];
      return [field, kept];
    })
  );
}

/** Works out a route. It reads no session, makes no database call, and logs nothing. */
export async function buildGuide(_previous: GuideState, form: FormData): Promise<GuideState> {
  if (!guideVisible()) notFound();
  const today = virginiaToday();
  const parsed = parseAnswers(form, today);
  if (!parsed.ok) return { status: 'invalid', errors: parsed.errors, values: valuesFrom(form) };
  const refused = guideAnswersSchema.shape.papers.safeParse(form.getAll('refused')).data ?? [];
  return {
    status: 'answered',
    answers: parsed.answers,
    values: valuesFrom(form, refused),
    refused,
    result: resultFor(parsed.answers, today, refused),
  };
}

/** Shows a kept set of answers again before it is saved. */
export async function previewGuide(answers: GuideAnswers): Promise<GuideResult | null> {
  if (!guideVisible()) notFound();
  const parsed = guideAnswersSchema.safeParse(answers);
  return parsed.success ? resultFor(parsed.data, virginiaToday()) : null;
}
