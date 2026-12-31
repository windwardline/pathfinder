import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { VIRGINIA_ID } from '@pathfinder/core';
import { GuideDocuments } from '../src/components/guide/GuideDocuments';

describe('the document lists under the ID guide', () => {
  it('counts the prison form for as many proofs of address as the rules do', () => {
    const rule = VIRGINIA_ID.uses.find(
      use => use.paper === 'prison-form' && use.purpose === 'residency-primary'
    );
    expect(rule?.fills).toBe(1);

    const html = renderToStaticMarkup(GuideDocuments());
    expect(html).toContain('The prison release form counts as one of the two.');
    expect(html).not.toContain('counts as both');
  });
});
