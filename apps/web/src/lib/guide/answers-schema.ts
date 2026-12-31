import { z } from 'zod';
// The rule types alone, so the browser never receives the database client.
import { PAPER_IDS } from '@pathfinder/core/src/rules/types';

/** Papers a step gives. A person cannot claim to hold these. */
const YIELDED = ['address-proofs', 'ssn-paper', 'state-id'] as const;

export const HELD_PAPERS = PAPER_IDS.filter(
  (paper): paper is Exclude<(typeof PAPER_IDS)[number], (typeof YIELDED)[number]> =>
    !(YIELDED as readonly string[]).includes(paper)
);

/** A real calendar day, as YYYY-MM-DD. */
export const daySchema = z.iso.date();

export const guideAnswersSchema = z.strictObject({
  papers: z.array(z.enum(HELD_PAPERS)).max(HELD_PAPERS.length),
  born: z.enum(['virginia', 'other-state', 'outside-us']),
  formIssuedOn: daySchema.optional(),
  releasedOn: daySchema.optional(),
});
