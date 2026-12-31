import type { ReactNode } from 'react';
import { LEGAL_AID, SNAP_URL, foodText, foodUnlocks } from '@/lib/food/copy';
import type { FoodResult } from '@/lib/food/result';
import { Contact, GuideSteps } from './GuideRoute';

/** The food guide's answer: a route, or where to go instead. */
export function FoodRoute({ result, children }: { result: FoodResult; children?: ReactNode }) {
  if (result.kind === 'legal-aid') {
    return (
      <div className="text-sm leading-relaxed">
        <p>
          SNAP has separate rules for people who are not U.S. citizens, and a wrong answer here could
          hurt you. A legal aid lawyer can tell you what applies to you. It is free.
        </p>
        <Contact phone={LEGAL_AID} />
        <p>
          <a
            href={SNAP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block py-3 text-spruce underline underline-offset-2"
          >
            The state’s SNAP page
          </a>
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="mb-4 text-sm leading-relaxed">{foodText.callFirst}</p>
      <GuideSteps steps={result.steps} finish={foodUnlocks} />
      {children}
    </>
  );
}

export function foodHeading(result: FoodResult): string {
  return result.kind === 'route' ? 'Your route to food' : 'This guide does not cover your case';
}
