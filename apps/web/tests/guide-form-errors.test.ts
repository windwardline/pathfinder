import { createElement, type ComponentProps, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Choice, Question } from '../src/components/guide/form-parts';
import { parseAnswers } from '../src/lib/guide/answers';

describe('a question that still needs an answer', () => {
  it('says so under its heading, above the choices, where the reader lands', () => {
    const html = renderToStaticMarkup(
      createElement(
        Question as FunctionComponent<Omit<ComponentProps<typeof Question>, 'children'>>,
        {
          legend: 'Where were you born?',
          name: 'born',
          problem: 'Choose where you were born.',
        },
        createElement(Choice, {
          type: 'radio', name: 'born', value: 'virginia', label: 'Virginia', checked: false, invalid: true,
        })
      )
    );
    expect(html).toContain('id="born-error"');
    expect(html.indexOf('Choose where you were born.')).toBeLessThan(html.indexOf('<input'));
  });

  it('names the date box by the words beside it', () => {
    const form = new FormData();
    form.append('papers', 'prison-form');
    const read = parseAnswers(form, '2026-12-31');
    expect(read.ok ? '' : read.errors.formIssuedOn).toContain('“I don’t know the date”');
  });
});
