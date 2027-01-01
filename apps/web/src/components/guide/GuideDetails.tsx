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
  // Someone still inside asks for Medicaid now. The notice is about SNAP, after they get out.
  const later = guide.stepKey === 'medicaid-inside';
  const notice = guide.notice && (
    <div className="mt-3 rounded-lg bg-amber-soft px-3.5 py-3 text-sm leading-relaxed">
      <p className="font-medium">{later ? 'Before you apply for SNAP' : 'Before you do this'}</p>
      <p className="mt-0.5">
        <WithPhones text={guide.notice} />
      </p>
    </div>
  );
  return (
    <>
      {!later && notice}
      <dl className="mt-3 grid gap-x-5 gap-y-2.5 text-sm leading-relaxed sm:grid-cols-[6.5rem_1fr]">
      {why && (
        <Row term="Why" className="guide-why">
          {guide.why}
        </Row>
      )}
      {(guide.goTo || guide.link) && (
        <Row term="Go to">
          <WithPhones text={guide.goTo ?? ''} />
          {guide.link && <Outside {...guide.link} />}
        </Row>
      )}
      {guide.todo && guide.todo.length > 0 && (
        <Row term="Do">
          <Lines items={guide.todo} />
          {guide.form && <Outside {...guide.form} />}
        </Row>
      )}
      {guide.tell && guide.tell.length > 0 && (
        <Row term="Say if true">
          <Bullets items={guide.tell} />
        </Row>
      )}
      {guide.bring.length > 0 && (
        <Row term={gathers ? 'What counts' : 'Bring'}>
          <Bullets items={guide.bring} />
        </Row>
      )}
      {guide.cost && <Row term="Cost">{guide.cost}</Row>}
      {guide.notes.length > 0 && (
        <Row term="Know this">
          <Lines items={guide.notes} />
        </Row>
      )}
      {guide.alsoUnlocks && <Row term="Helps later">{guide.alsoUnlocks}</Row>}
      <Row term="Source">
        <a
          href={guide.source.url}
          target="_blank"
          rel="noreferrer"
          className="guide-source -my-3 inline-block py-3 text-spruce underline underline-offset-2"
        >
          {guide.source.label}
        </a>
        <span className="block text-ink-soft">Checked {longDate(guide.source.checkedOn)}</span>
      </Row>
      </dl>
      {later && notice}
    </>
  );
}

function Outside({ label, url }: { label: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="guide-source -my-1.5 block w-fit py-3 text-spruce underline underline-offset-2"
    >
      {label}
    </a>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <div className="space-y-1.5">
      {items.map(item => (
        <p key={item}>
          <WithPhones text={item} />
        </p>
      ))}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="guide-tick list-disc space-y-0.5 pl-4">
      {items.map(item => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const PHONE = /((?:1-)?\d{3}-\d{3}-\d{4})/;

/** Turns each phone number in a sentence into a link that dials it. */
function WithPhones({ text }: { text: string }) {
  return text.split(PHONE).map((part, index) =>
    PHONE.test(part) ? (
      <a
        key={index}
        href={`tel:+1${part.replace(/^1-/, '').replaceAll('-', '')}`}
        className="-my-3 inline-block whitespace-nowrap py-3 text-spruce underline underline-offset-2"
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

function Row({
  term,
  className = '',
  children,
}: {
  term: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`contents ${className}`}>
      <dt className="font-medium text-ink-soft max-sm:-mb-2">{term}</dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
