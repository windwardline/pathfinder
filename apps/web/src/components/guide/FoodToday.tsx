import { VIRGINIA_FOOD } from '@pathfinder/core/src/rules/virginia-food';
import type { RouteStep } from '@/lib/client-api';
import { longDate } from '@/lib/guide/copy';

const LINK = 'text-spruce underline underline-offset-2';

const rule = (id: string) => {
  const found = VIRGINIA_FOOD.uses.find(item => item.id === `va-food.rule.${id}`);
  if (!found) throw new Error(`The food rulebook has no rule for ${id}.`);
  return found.source;
};

/** Food help stays in reach while any step of a saved food route is open. */
export const foodStillOpen = (steps: RouteStep[]) =>
  steps.some(step => step.guide?.guide === 'va-food' && step.status !== 'COMPLETED');

/** Benefits take days. This is for someone who needs to eat before then. */
export function FoodToday() {
  const line = rule('call-211');
  const banks = rule('food-banks');
  return (
    <section
      aria-labelledby="food-today"
      className="guide-intro mb-8 max-w-xl rounded-xl border border-hairline bg-surface px-4 py-3.5 text-sm leading-relaxed sm:px-5"
    >
      <h2 id="food-today" className="font-serif text-lg leading-snug">
        Need food today?
      </h2>
      <p>
        Call{' '}
        <a href="tel:211" className={`-my-3 inline-block py-3 ${LINK}`}>
          2-1-1
        </a>
        . It is free and confidential, and can point you to food near you. People answer Monday to
        Friday, 9 a.m. to 5 p.m.
      </p>
      <p>
        Any time, look up your zip code to{' '}
        <a href={banks.url} target="_blank" rel="noreferrer" className={`-my-3 inline-block py-3 ${LINK}`}>
          find a food bank or pantry
        </a>
        . Call before you go.
      </p>
      <p className="mt-1 text-[13px] text-ink-soft">
        Source:{' '}
        <a href={line.url} target="_blank" rel="noreferrer" className={`-my-3 inline-block py-3 ${LINK}`}>
          {line.label}
        </a>
        . Checked {longDate(line.checkedOn)}.
      </p>
    </section>
  );
}
