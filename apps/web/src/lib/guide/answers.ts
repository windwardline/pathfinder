import type { GuideAnswers, PaperId } from '@pathfinder/core';
import { HELD_PAPERS, daySchema } from './answers-schema';

export type AnswerField = 'papers' | 'formIssuedOn' | 'releasedOn' | 'born' | 'ssn' | 'address';
export type AnswerErrors = Partial<Record<AnswerField, string>>;

const ASIDE: readonly PaperId[] = ['ssn-known', 'relative-with-id'];
const CHOICES = HELD_PAPERS.filter(paper => !ASIDE.includes(paper));

/** Today's date in Virginia. The offices there decide whether a paper is still good. */
export function virginiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function parseAnswers(
  form: FormData,
  today: string
): { ok: true; answers: GuideAnswers } | { ok: false; errors: AnswerErrors } {
  const errors: AnswerErrors = {};
  const text = (name: string) => String(form.get(name) ?? '').trim();

  const readChoices = (field: 'papers' | 'address'): PaperId[] => {
    const ticked = form.getAll(field).map(String);
    if (ticked.length === 0) {
      errors[field] = 'Tick what you have, or tick "None of these".';
      return [];
    }
    if (ticked.includes('none')) {
      if (ticked.length > 1) {
        errors[field] = 'You ticked "None of these" and a paper. Which is right?';
      }
      return [];
    }
    if (!ticked.every(item => (CHOICES as readonly string[]).includes(item))) {
      errors[field] = 'Tick papers from this list.';
      return [];
    }
    return ticked as PaperId[];
  };

  const readDay = (field: 'formIssuedOn' | 'releasedOn'): string | undefined => {
    const value = text(field);
    if (!value) return undefined;
    if (!daySchema.safeParse(value).success) errors[field] = 'Enter a real date.';
    else if (value > today) errors[field] = 'This date is in the future. Check it.';
    else return value;
    return undefined;
  };

  const papers = [...readChoices('papers'), ...readChoices('address')];

  let formIssuedOn: string | undefined;
  let releasedOn: string | undefined;
  if (papers.includes('prison-form')) {
    const unknown = text('formDateUnknown') === 'yes';
    formIssuedOn = readDay('formIssuedOn');
    releasedOn = readDay('releasedOn');
    if (!errors.formIssuedOn && unknown === Boolean(formIssuedOn)) {
      errors.formIssuedOn = unknown
        ? 'You entered a date and ticked “I don’t know the date”. Which is right?'
        : 'Enter the date printed on the form, or tick “I don’t know the date”.';
    }
  }

  const born = text('born');
  if (born !== 'virginia' && born !== 'other-state' && born !== 'outside-us') {
    errors.born = 'Choose where you were born.';
  }
  const ssn = text('ssn');
  if (ssn === 'yes') papers.push('ssn-known');
  else if (ssn !== 'no') errors.ssn = 'Choose yes or no.';
  if (text('relative') === 'yes') papers.push('relative-with-id');

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const refused = new Set(form.getAll('refused').map(String));
  const kept = [...new Set(papers)].filter(paper => !refused.has(paper));
  const keepsForm = kept.includes('prison-form');
  return {
    ok: true,
    answers: {
      papers: kept,
      born: born as GuideAnswers['born'],
      ...(keepsForm && formIssuedOn ? { formIssuedOn } : {}),
      ...(keepsForm && releasedOn ? { releasedOn } : {}),
    },
  };
}
