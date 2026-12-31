import { VIRGINIA_ID, type Purpose } from '@pathfinder/core';
import { SSN_PAPERS, kindNames, paperNames } from '@/lib/guide/copy';

const YIELDED = new Set(VIRGINIA_ID.steps.flatMap(step => step.yields));

function named(purpose: Purpose): string[] {
  return VIRGINIA_ID.uses
    .filter(
      use =>
        use.purpose === purpose && (use.paper === 'birth-certificate' || !YIELDED.has(use.paper))
    )
    .map(
      use =>
        `${use.kind ? kindNames[use.kind] : paperNames[use.paper].name}${use.validDays ? `, under ${use.validDays} days old` : ''}`
    )
    .filter((name, index, all) => all.indexOf(name) === index);
}

/** The lists behind the guide, as plain page text. */
export function GuideDocuments() {
  return (
    <section aria-labelledby="guide-documents" className="mt-12 border-t border-hairline pt-8">
      <h2 id="guide-documents" className="font-serif text-2xl">
        What Virginia accepts
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        These are the most common papers, not every paper on the state’s lists.
      </p>
      <h3 className="mt-6 font-serif text-xl">For a state ID card</h3>
      <div className="mt-3 grid gap-5 sm:grid-cols-2">
        <List title="Who you are: one" items={named('identity')} />
        <List title="That you are in the U.S. legally: one" items={named('legal-presence')} />
        <List
          title="Where you live: two, at least one from this list"
          items={named('residency-primary')}
          note="The prison release form counts as one of the two."
        />
        <List title="Where you live: these count for one of the two" items={named('residency-secondary')} />
        <List
          title="Social Security number: one"
          items={['Your number, if you know it and DMV can confirm it', ...SSN_PAPERS]}
        />
      </div>
      <h3 className="mt-8 font-serif text-xl">For a Virginia birth certificate</h3>
      <div className="mt-3 grid gap-5 sm:grid-cols-2">
        <List title="One of these" items={named('birth-primary')} />
        <List title="Or two of these" items={named('birth-secondary')} />
      </div>
    </section>
  );
}

function List({ title, items, note }: { title: string; items: string[]; note?: string }) {
  return (
    <div>
      <h4 className="text-sm font-medium">{title}</h4>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-snug text-ink-soft">
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {note && <p className="mt-1.5 text-sm text-ink-soft">{note}</p>}
    </div>
  );
}
