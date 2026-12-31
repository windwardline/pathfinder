import { describe, expect, it } from 'vitest';
import { parseAnswers, virginiaToday } from '../src/lib/guide/answers';

const TODAY = '2026-12-31';

function form(entries: Array<[string, string]>) {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

const complete: Array<[string, string]> = [
  ['papers', 'prison-form'],
  ['formIssuedOn', '2026-12-03'],
  ['releasedOn', '2026-12-03'],
  ['born', 'virginia'],
  ['ssn', 'yes'],
  ['address', 'none'],
];
const without = (name: string) => complete.filter(([field]) => field !== name);

function errorsFor(entries: Array<[string, string]>) {
  const parsed = parseAnswers(form(entries), TODAY);
  return parsed.ok ? {} : parsed.errors;
}

describe('guide answers', () => {
  it('judges the day in Virginia', () => {
    expect(virginiaToday(new Date('2027-04-03T02:00:00Z'))).toBe('2027-04-02');
    expect(virginiaToday(new Date('2027-04-03T12:00:00Z'))).toBe('2027-04-03');
  });

  it('reads a complete form', () => {
    expect(parseAnswers(form(complete), TODAY)).toEqual({
      ok: true,
      answers: {
        papers: ['prison-form', 'ssn-known'],
        born: 'virginia',
        formIssuedOn: '2026-12-03',
        releasedOn: '2026-12-03',
      },
    });
  });

  it('adds address papers, a relative, and drops refused papers', () => {
    const parsed = parseAnswers(
      form([
        ['papers', 'medicaid-card'],
        ['papers', 'dd214'],
        ['born', 'virginia'],
        ['ssn', 'no'],
        ['address', 'lease'],
        ['relative', 'yes'],
        ['refused', 'dd214'],
      ]),
      TODAY
    );
    expect(parsed).toEqual({
      ok: true,
      answers: { papers: ['medicaid-card', 'lease', 'relative-with-id'], born: 'virginia' },
    });
  });

  it('needs an answer to each question', () => {
    expect(Object.keys(errorsFor([])).sort()).toEqual(['address', 'born', 'papers', 'ssn']);
  });

  it('asks which is right when "none" is ticked with a paper', () => {
    expect(errorsFor([...complete, ['papers', 'none']])).toHaveProperty('papers');
    expect(errorsFor([...complete, ['address', 'lease']])).toHaveProperty('address');
  });

  it('needs the prison form date, or "I don\'t know"', () => {
    expect(errorsFor(without('formIssuedOn'))).toHaveProperty('formIssuedOn');
    expect(errorsFor([...without('formIssuedOn'), ['formDateUnknown', 'yes']])).toEqual({});
    expect(errorsFor([...complete, ['formDateUnknown', 'yes']])).toHaveProperty('formIssuedOn');
  });

  it('ignores the form date when the prison form is not ticked', () => {
    const parsed = parseAnswers(
      form([
        ['papers', 'none'],
        ['formIssuedOn', '2099-01-01'],
        ['born', 'virginia'],
        ['ssn', 'yes'],
        ['address', 'none'],
      ]),
      TODAY
    );
    expect(parsed).toEqual({ ok: true, answers: { papers: ['ssn-known'], born: 'virginia' } });
  });

  it('rejects a future date, an impossible date, and an unknown paper', () => {
    expect(errorsFor([...without('formIssuedOn'), ['formIssuedOn', '2027-01-01']])).toHaveProperty(
      'formIssuedOn'
    );
    expect(errorsFor([...without('releasedOn'), ['releasedOn', '2026-02-30']])).toHaveProperty(
      'releasedOn'
    );
    expect(errorsFor([...complete, ['papers', 'library-card']])).toHaveProperty('papers');
    expect(errorsFor([...without('papers'), ['papers', 'state-id']])).toHaveProperty('papers');
  });

  it('accepts a form dated today', () => {
    expect(errorsFor([...without('formIssuedOn'), ['formIssuedOn', TODAY]])).toEqual({});
  });
});
