import type { GuideRecord } from '@pathfinder/core';
import { longDate } from '@/lib/guide/copy';

/** Why, where, what to bring, cost, and source for one guide step. */
export function GuideDetails({
  guide,
  why = true,
}: {
  guide: GuideRecord;
  /** Off where the card already says why under its own heading. */
  why?: boolean;
}) {
  const gathers = guide.stepKey.startsWith('gather-');
  return (
    <>
      {guide.notice && (
        <div className="mt-3 rounded-lg bg-amber-soft px-3.5 py-3 text-sm leading-relaxed">
          <p className="font-medium">Before you do this</p>
          <p className="mt-0.5">{guide.notice}</p>
        </div>
      )}
      <dl className="mt-3 grid gap-x-5 gap-y-2.5 text-sm leading-relaxed sm:grid-cols-[6.5rem_1fr]">
      {why && <Row term="Why">{guide.why}</Row>}
      {guide.goTo && <Row term="Go to">{guide.goTo}</Row>}
      {guide.bring.length > 0 && (
        <Row term={gathers ? 'What counts' : 'Bring'}>
          <ul className="list-disc space-y-0.5 pl-4">
            {guide.bring.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Row>
      )}
      {guide.cost && <Row term="Cost">{guide.cost}</Row>}
      {guide.notes.length > 0 && (
        <Row term="Know this">
          {guide.notes.map(note => (
            <p key={note}>{note}</p>
          ))}
        </Row>
      )}
      <Row term="Source">
        <a
          href={guide.source.url}
          target="_blank"
          rel="noreferrer"
          className="guide-source -my-3 inline-block py-3 text-spruce underline underline-offset-2"
        >
          {guide.source.label}
        </a>
        , checked {longDate(guide.source.checkedOn)}
      </Row>
      </dl>
    </>
  );
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="font-medium text-ink-soft max-sm:-mb-2">{term}</dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
