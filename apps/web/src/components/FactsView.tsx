'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileText, Loader2, Plus, Check, X, Pencil, CalendarX } from 'lucide-react';
import { api, FactPayload, FactRecord, RerouteRecord } from '@/lib/client-api';
import { StatusBadge } from './StatusBadge';
import { RerouteSummary } from './RerouteSummary';
import { Loading } from './Loading';
import { ErrorState } from './ErrorState';
import { cn } from '@/lib/utils';
import {
  FACT_TYPE_LABELS,
  affectedActionIds,
  CONSTRAINT_LABELS,
  MATTERS,
  buildFactCorrectionPayload,
  canLinkResolution,
  mattersLabel,
} from '@/lib/fact-presentation';
import { keepFocus } from '@/lib/focus';
import { dayHasPassed } from '@/lib/obligations';
import { toLocalInput } from '@/lib/local-time';
import { deriveDeadlineSeverity } from '@/lib/deadline-policy';
import { NotConfirmed, saveFact, saveFactChange } from '@/lib/save-fact';

/**
 * Fact Confirmation: the trust boundary made visible. Proposed Facts are
 * reviewed with their evidence and provenance; only explicit confirmation
 * lets a fact affect the Route, and confirming may trigger a Reroute.
 */
export function FactsView() {
  const [facts, setFacts] = useState<FactRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reroute, setReroute] = useState<RerouteRecord | null>(null);
  const [busyFactId, setBusyFactId] = useState<string | null>(null);
  const [correctingFactId, setCorrectingFactId] = useState<string | null>(null);
  const [expiringFactId, setExpiringFactId] = useState<string | null>(null);
  const [correctionTitle, setCorrectionTitle] = useState('');
  const [correctionDescription, setCorrectionDescription] = useState('');
  const [correctionResolver, setCorrectionResolver] = useState('');
  const [correctionWhen, setCorrectionWhen] = useState('');

  const refresh = useCallback(async () => {
    try {
      const { facts } = await api.getFacts();
      setFacts(facts);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Facts could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getFacts()
      .then(({ facts }) => {
        if (cancelled) return;
        setFacts(facts);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setLoadError(e instanceof Error ? e.message : 'Facts could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const act = async (
    factId: string,
    action: 'confirm' | 'reject',
    resolutionActionId?: string
  ) => {
    setBusyFactId(factId);
    setNotice(null);
    try {
      if (action === 'confirm') {
        const result = await api.confirmFact(factId, resolutionActionId);
        await refresh();
        if (result.reroute) setReroute(result.reroute);
        else setNotice('Fact confirmed. Your Route is unchanged.');
      } else {
        await api.rejectFact(factId);
        await refresh();
        setNotice('Fact rejected. It will never affect your Route.');
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'That did not work. Please try again.');
    } finally {
      setBusyFactId(null);
      keepFocus('fact-notice');
    }
  };

  const beginCorrection = (fact: FactRecord) => {
    setCorrectingFactId(fact.id);
    setCorrectionTitle(factTitle(fact));
    setCorrectionDescription(fact.payload?.value?.description ?? '');
    setCorrectionResolver(fact.payload?.value?.resolutionActionId ?? '');
    const date = factInstant(fact);
    setCorrectionWhen(date ? toLocalInput(date) : '');
    setNotice(null);
  };

  const submitCorrection = async (factId: string) => {
    const isAppointment = facts?.find(fact => fact.id === factId)?.payload?.key === 'OBLIGATION';
    if (isAppointment && dayHasPassed(new Date(correctionWhen), new Date())) {
      setNotice(PASSED);
      return;
    }
    setBusyFactId(factId);
    setNotice(null);
    try {
      const current = facts?.find(fact => fact.id === factId);
      if (!current?.payload) throw new Error('The current Fact could not be loaded.');
      const date = factInstant(current);
      const change = await saveFactChange(
        factId,
        buildFactCorrectionPayload(
          current.payload,
          correctionTitle,
          correctionDescription,
          canLinkResolution(current.payload) ? correctionResolver : undefined,
          // An untouched field keeps the stored instant, seconds included.
          date && correctionWhen !== toLocalInput(date)
            ? new Date(correctionWhen).toISOString()
            : undefined
        )
      );
      await refresh();
      setCorrectingFactId(null);
      if (change) setReroute(change);
      else setNotice('Saved. Your Route is unchanged.');
    } catch (e) {
      // A change that saved but did not confirm is waiting in the review list.
      if (e instanceof NotConfirmed) {
        await refresh();
        setCorrectingFactId(null);
      }
      setNotice(e instanceof Error ? e.message : 'The change could not be saved.');
    } finally {
      setBusyFactId(null);
      keepFocus('fact-notice');
    }
  };

  const expire = async (factId: string) => {
    setBusyFactId(factId);
    setNotice(null);
    try {
      const result = await api.expireFact(factId);
      await refresh();
      if (result.reroute) setReroute(result.reroute);
      else setNotice('Fact taken off. Your Route is unchanged.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'It could not be taken off. Please try again.');
    } finally {
      setBusyFactId(null);
      keepFocus('fact-notice');
    }
  };

  if (loading) {
    return <Loading label="Loading facts" />;
  }
  if (loadError && !facts) {
    return <ErrorState message={loadError} onRetry={refresh} />;
  }

  const visibleFacts = (facts ?? []).filter(f => f.payload?.key !== 'DEPENDENCY');
  const proposed = visibleFacts.filter(f => f.status === 'PROPOSED');
  const confirmed = visibleFacts.filter(f => f.status === 'CONFIRMED');
  const inactive = visibleFacts.filter(f =>
    ['REJECTED', 'SUPERSEDED', 'EXPIRED'].includes(f.status)
  );

  return (
    <div>
      <header className="mb-5 md:mb-8">
        <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">
          What your Route is built from
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
          Add what you know, or change what is wrong. Your Route follows what you confirm on
          this page and nothing else.
        </p>
      </header>

      <CaptureBox
        facts={facts ?? []}
        onCaptured={refresh}
        onSaved={(change, isGoal) => {
          setReroute(change);
          setNotice(
            change
              ? null
              : isGoal
                ? 'Goal added. When you add a step, say that it helps this goal.'
                : 'Added. Your Route is unchanged.'
          );
        }}
      />

      {notice && (
        <p id="fact-notice" tabIndex={-1} role="status" className="sticky top-16 z-10 mt-4 rounded-lg border border-hairline bg-raised px-4 py-3 text-sm text-ink shadow-sm md:top-4">
          {notice}
        </p>
      )}

      <section aria-labelledby="proposed-heading" className="mt-8">
        <h2 id="proposed-heading" className="flex items-center gap-2.5 text-sm font-medium">
          Awaiting your review
          {proposed.length > 0 && (
            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs text-amber">
              {proposed.length}
            </span>
          )}
        </h2>
        {proposed.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-hairline px-5 py-6 text-sm text-ink-faint">
            Nothing to review. What Pathfinder finds in text you paste waits here.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[13px] text-ink-faint">
              Confirm a Fact only if it is right. You will see what it changes.
            </p>
            <ul className="mt-4 space-y-4">
              {proposed.map(fact => (
                <ProposedFactCard
                  key={fact.id}
                  fact={fact}
                  affected={affects(fact, confirmed)}
                  resolvers={resolversFor(fact, confirmed)}
                  busy={busyFactId === fact.id}
                  onConfirm={resolver => act(fact.id, 'confirm', resolver)}
                  onReject={() => act(fact.id, 'reject')}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="confirmed-heading" className="mt-12">
        <h2 id="confirmed-heading" className="text-sm font-medium">
          What you confirmed
        </h2>
        {confirmed.length === 0 ? (
          <p className="mt-3 text-sm text-ink-faint">Nothing confirmed yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {confirmed.map(fact => (
              <li
                key={fact.id}
                className="rounded-lg border border-hairline bg-surface px-4 py-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block text-sm [overflow-wrap:anywhere]">
                      {factTitle(fact)}
                    </span>
                    <span className="mt-0.5 block text-[13px] font-medium text-ink-soft">
                      {factTypeLabel(fact)}
                      {affects(fact, confirmed) && (
                        <span className="font-normal"> · Affects {affects(fact, confirmed)}</span>
                      )}
                    </span>
                    {factDate(fact) && (
                      <span className="mt-0.5 block text-[13px] text-ink-soft">{factDate(fact)}</span>
                    )}
                  </span>
                  {fact.payload?.value?.status === 'COMPLETED' && <StatusBadge status="COMPLETED" />}
                </div>
                <div className="-mb-2 flex flex-wrap items-start gap-x-1 sm:gap-x-3">
                {fact.payload?.value?.status !== 'COMPLETED' && (
                  <>
                    <button
                      onClick={() => beginCorrection(fact)}
                      disabled={busyFactId === fact.id}
                      className="-ml-2 min-h-11 inline-flex items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-soft hover:bg-raised disabled:opacity-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Change
                    </button>
                    <button
                      onClick={() => setExpiringFactId(fact.id)}
                      aria-expanded={expiringFactId === fact.id}
                      disabled={busyFactId === fact.id}
                      className="min-h-11 inline-flex items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-soft hover:bg-raised disabled:opacity-50"
                    >
                      <CalendarX className="h-3.5 w-3.5" aria-hidden="true" />
                      No longer current
                    </button>
                  </>
                )}
                  <ProvenanceDetails fact={fact} inline />
                </div>
                {expiringFactId === fact.id && (
                  <div className="mt-2 rounded-lg bg-raised p-4">
                    <p className="text-sm leading-relaxed">
                      Take “{factTitle(fact)}” off your Route? You cannot undo this. If it becomes true
                      again, add it again.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setExpiringFactId(null);
                          expire(fact.id);
                        }}
                        className="min-h-11 rounded-lg bg-spruce px-4 py-2 text-sm font-medium text-paper"
                      >
                        Take it off
                      </button>
                      <button
                        onClick={() => setExpiringFactId(null)}
                        className="min-h-11 rounded-lg px-4 py-2 text-sm text-ink-soft hover:bg-surface"
                      >
                        Keep it
                      </button>
                    </div>
                  </div>
                )}
                {correctingFactId === fact.id && (
                  <div className="mt-3 rounded-lg bg-raised p-4">
                    <label className="block text-[13px] text-ink-soft" htmlFor={`correction-title-${fact.id}`}>
                      What it should say
                    </label>
                    <input
                      id={`correction-title-${fact.id}`}
                      value={correctionTitle}
                      onChange={event => setCorrectionTitle(event.target.value)}
                      maxLength={120}
                      className="min-h-11 mt-1 w-full rounded-lg border border-field bg-paper px-3 py-2 text-base sm:text-sm focus:border-spruce"
                    />
                    {fact.payload?.key === 'ACTION' && (
                      <>
                        <label className="mt-3 block text-[13px] text-ink-soft" htmlFor={`correction-description-${fact.id}`}>
                          More detail
                        </label>
                        <input
                          id={`correction-description-${fact.id}`}
                          value={correctionDescription}
                          onChange={event => setCorrectionDescription(event.target.value)}
                          maxLength={500}
                          className="min-h-11 mt-1 w-full rounded-lg border border-field bg-paper px-3 py-2 text-base sm:text-sm focus:border-spruce"
                        />
                      </>
                    )}
                    {factInstant(fact) && (
                      <label className="mt-3 block text-[13px] text-ink-soft">
                        {fact.payload?.key === 'DEADLINE' ? 'Due date and time' : 'Date and time'}
                        <input
                          type="datetime-local"
                          value={correctionWhen}
                          onChange={event => setCorrectionWhen(event.target.value)}
                          className="min-h-11 mt-1 w-full rounded-lg border border-field bg-paper px-3 py-2 text-base sm:text-sm focus:border-spruce"
                        />
                      </label>
                    )}
                    {fact.payload && canLinkResolution(fact.payload) && (
                      <ResolverField
                        id={`correction-resolver-${fact.id}`}
                        value={correctionResolver}
                        onChange={setCorrectionResolver}
                        resolvers={resolversFor(fact, confirmed)}
                        limit={fact.payload.key === 'CONSTRAINT'}
                      />
                    )}
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => submitCorrection(fact.id)}
                        disabled={
                          busyFactId === fact.id ||
                          !correctionTitle.trim() ||
                          (Boolean(factInstant(fact)) && !correctionWhen)
                        }
                        className="min-h-11 rounded-lg bg-spruce px-3 py-2 text-[13px] font-medium text-paper disabled:opacity-50"
                      >
                        Save change
                      </button>
                      <button
                        onClick={() => setCorrectingFactId(null)}
                        disabled={busyFactId === fact.id}
                        className="min-h-11 rounded-lg px-3 py-2 text-[13px] text-ink-soft hover:bg-surface"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {inactive.length > 0 && (
        <section aria-labelledby="fact-history-heading" className="mt-12">
          <h2 id="fact-history-heading" className="text-sm font-medium">Fact history</h2>
          <p className="mt-1.5 text-[13px] text-ink-faint">
            Facts you turned down, replaced, or took off. They do not affect your Route.
          </p>
          <ul className="mt-4 space-y-2">
            {inactive.map(fact => (
              <li key={fact.id} className="flex items-center justify-between gap-4 rounded-lg bg-raised px-4 py-3">
                <span className="min-w-0 text-sm text-ink-soft [overflow-wrap:anywhere]">
                  {factTitle(fact)}
                </span>
                <StatusBadge status={fact.status} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {reroute && <RerouteSummary reroute={reroute} onClose={() => setReroute(null)} closeLabel="Done" />}
    </div>
  );
}

function factTypeLabel(fact: FactRecord) {
  const key = fact.payload?.key;
  return key && key !== 'DEPENDENCY' ? FACT_TYPE_LABELS[key] : 'Fact';
}

function factTitle(fact: FactRecord) {
  const value = fact.payload?.value;
  return value?.title ?? value?.description ?? factTypeLabel(fact);
}

/** The one date a Fact carries, if it has one that a person set. */
function factInstant(fact: FactRecord): string | undefined {
  const { key, value } = fact.payload ?? {};
  if (key === 'DEADLINE') return value?.dueAt;
  return key === 'OBLIGATION' ? value?.startAt : undefined;
}

/** The steps a Fact acts on, by name. */
function affects(fact: FactRecord, confirmed: FactRecord[]) {
  const ids = fact.payload ? affectedActionIds(fact.payload) : [];
  return confirmed
    .filter(other => other.id !== fact.id && ids.includes(other.id))
    .map(factTitle)
    .join(', ');
}

/** When a Deadline is due or an Obligation starts, in the reader's own time. */
function factDate(fact: FactRecord) {
  const { dueAt, startAt } = fact.payload?.value ?? {};
  const format = (iso: string) =>
    new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  if (dueAt) return `Due ${format(dueAt)}`;
  return startAt ? `Starts ${format(startAt)}` : undefined;
}

function factDescription(fact: FactRecord) {
  const value = fact.payload?.value;
  if (value?.description) return value.description;
  const date = factDate(fact);
  if (date) return date;
  if (fact.payload?.key === 'GOAL' && value?.priority != null) {
    return `Matters ${mattersLabel(value.priority).toLowerCase()}`;
  }
  return factTitle(fact);
}

/** Confirmed Actions that could take care of a Fact, never the ones it holds back. */
function resolversFor(fact: FactRecord, confirmed: FactRecord[]) {
  const affected = fact.payload ? affectedActionIds(fact.payload) : [];
  return confirmed.filter(
    candidate => candidate.payload?.key === 'ACTION' && !affected.includes(candidate.id)
  );
}

function ResolverField({
  id,
  value,
  onChange,
  resolvers,
  limit,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  resolvers: FactRecord[];
  /** A limit nothing takes care of is planned around. It never holds a step back. */
  limit: boolean;
}) {
  return (
    <div className="mt-3">
      {resolvers.length > 0 && (
        <SelectFactReference
          id={id}
          label="Which step takes care of this?"
          value={value}
          onChange={onChange}
          facts={resolvers}
        />
      )}
      {!value && (
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-faint">
          {limit
            ? 'Without one, this stays on the step as something to plan around.'
            : resolvers.length > 0
            ? 'Without one, the step this affects keeps waiting until you mark this Fact no longer current.'
            : 'To link the step that takes care of this, confirm that step first. Until then, the step this affects keeps waiting.'}
        </p>
      )}
    </div>
  );
}

function ProposedFactCard({
  fact,
  affected,
  resolvers,
  busy,
  onConfirm,
  onReject,
}: {
  fact: FactRecord;
  affected: string;
  resolvers: FactRecord[];
  busy: boolean;
  onConfirm: (resolutionActionId?: string) => void;
  onReject: () => void;
}) {
  const source = fact.provenance?.[0]?.source;
  const [resolver, setResolver] = useState('');
  const needsResolver =
    fact.payload != null &&
    canLinkResolution(fact.payload) &&
    !fact.payload.value.resolutionActionId;

  return (
    <li id={`fact-${fact.id}`} tabIndex={-1} className="rounded-xl border border-amber/30 bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <StatusBadge status="PROPOSED" />
          {fact.supersedesFactId && (
            <span className="ml-2 text-[13px] font-medium text-ink-soft">
              A change to something you confirmed
            </span>
          )}
          <h3 className="mt-2.5 font-serif text-lg leading-snug [overflow-wrap:anywhere]">
            {factTitle(fact)}
          </h3>
          <p className="mt-1 text-[13px] font-medium text-ink-soft">
            {factTypeLabel(fact)}
            {affected && <span className="font-normal"> · Affects {affected}</span>}
          </p>
          {factDescription(fact) && factDescription(fact) !== factTitle(fact) && (
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
              {factDescription(fact)}
            </p>
          )}
        </div>
      </div>

      {fact.payload?.sourceText && (
        <blockquote className="mt-3 border-l-2 border-hairline pl-3 text-sm italic leading-relaxed text-ink-faint">
          “{fact.payload.sourceText}”
        </blockquote>
      )}

      <p className="mt-3 text-[13px] text-ink-soft">
        {source === 'ai_extraction'
          ? 'Found by AI in the text you pasted. Check it against the original.'
          : source === 'seed_demonstration'
            ? 'Part of a made-up example'
            : 'Added by you'}
      </p>
      <ProvenanceDetails fact={fact} />

      {needsResolver && (
        <ResolverField
          id={`resolver-${fact.id}`}
          value={resolver}
          onChange={setResolver}
          resolvers={resolvers}
          limit={fact.payload?.key === 'CONSTRAINT'}
        />
      )}

      <div className="mt-4 flex items-center gap-2.5">
        <button
          onClick={() => onConfirm(resolver || undefined)}
          disabled={busy}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-spruce px-4 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Confirm
        </button>
        <button
          onClick={onReject}
          disabled={busy}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-hairline px-4 py-2 text-sm text-ink-soft transition-colors hover:bg-raised disabled:opacity-60"
        >
          <X className="h-3.5 w-3.5" />
          Reject
        </button>
      </div>
    </li>
  );
}

function ProvenanceDetails({ fact, inline = false }: { fact: FactRecord; inline?: boolean }) {
  const records = fact.provenance ?? [];
  if (records.length === 0) {
    return <span className="mt-1 block text-[13px] text-ink-faint">Source not recorded</span>;
  }
  return (
    <details className={cn('text-[13px] text-ink-soft open:basis-full', inline ? 'px-2' : 'mt-2')}>
      <summary
        className={cn(
          'min-h-11 cursor-pointer py-3 text-spruce underline-offset-2 hover:underline',
          inline && 'list-none [&::-webkit-details-marker]:hidden'
        )}
      >
        {inline ? 'Source' : 'Where this came from'}
      </summary>
      <ol className="mt-2 space-y-2 rounded-lg bg-raised p-3">
        {records.map(record => (
          <li key={record.id}>
            <p className="font-medium text-ink">{provenanceLabel(record.source)}</p>
            <p className="mt-0.5">{new Date(record.createdAt).toLocaleString()}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}

function provenanceLabel(source: string) {
  const labels: Record<string, string> = {
    ai_extraction: 'AI found it in text you pasted',
    user_input: 'You added it',
    user_confirmation: 'You confirmed it',
    user_correction: 'You changed it',
    user_completion: 'You marked it done',
    user_reopening: 'You put it back',
    verified_rule: 'Official rule',
    seed_demonstration: 'A made-up example',
  };
  return labels[source] ?? source.replaceAll('_', ' ');
}

const PASSED = 'This date has passed. Check it.';

type ManualFactKind = 'ACTION' | 'GOAL' | 'REQUIREMENT' | 'CONSTRAINT' | 'OBLIGATION' | 'DEADLINE' | 'BLOCKER';

const MANUAL_FACT_OPTIONS: Array<{ value: ManualFactKind; label: string; help: string }> = [
  { value: 'ACTION', label: 'Something to do', help: 'Such as “Apply for a transit pass”.' },
  { value: 'OBLIGATION', label: 'An appointment I must keep', help: 'Such as a court date or a meeting with your officer.' },
  { value: 'DEADLINE', label: 'A due date', help: 'The last day for one of your steps.' },
  { value: 'REQUIREMENT', label: 'Something needed first', help: 'Such as “The job needs a state ID”.' },
  { value: 'BLOCKER', label: 'Something stopping me now', help: 'Such as “The office is closed until Monday”.' },
  { value: 'CONSTRAINT', label: 'Something that limits me', help: 'Such as “No bus before 10 a.m.”' },
  { value: 'GOAL', label: 'What I am working toward', help: 'Such as “Get my own apartment”.' },
];

function CaptureBox({
  facts,
  onCaptured,
  onSaved,
}: {
  facts: FactRecord[];
  onCaptured: () => Promise<void>;
  /** A typed Fact is confirmed on saving, so it may have changed the Route. */
  onSaved: (reroute: RerouteRecord | null, isGoal: boolean) => void;
}) {
  const [mode, setMode] = useState<'paste' | 'manual'>('paste');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<ManualFactKind>('ACTION');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetActionId, setTargetActionId] = useState('');
  const [resolutionActionId, setResolutionActionId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [priority, setPriority] = useState(50);
  const [constraintType, setConstraintType] = useState('TRANSPORTATION');
  const [hardness, setHardness] = useState('HARD');
  const [dateTime, setDateTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [manualStep, setManualStep] = useState<1 | 2>(1);
  const [guidedIntake, setGuidedIntake] = useState(
    () => facts.filter(fact => fact.payload?.key !== 'DEPENDENCY').length === 0
  );
  const actionOptions = facts.filter(
    fact => fact.status === 'CONFIRMED' && fact.payload?.key === 'ACTION' && fact.payload.value.status !== 'COMPLETED'
  );
  const goalOptions = facts.filter(
    fact => fact.status === 'CONFIRMED' && fact.payload?.key === 'GOAL' && fact.payload.value.status === 'ACTIVE'
  );
  const needsTarget = ['REQUIREMENT', 'CONSTRAINT', 'DEADLINE', 'BLOCKER'].includes(kind);
  const needsDate = ['OBLIGATION', 'DEADLINE'].includes(kind);

  const buildManualPayload = (): FactPayload => {
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    if (kind === 'ACTION') {
      return {
        key: 'ACTION',
        value: {
          title: cleanTitle,
          description: cleanDescription,
          status: 'OPEN',
          ...(goalId ? { goalId } : {}),
        },
      };
    }
    if (kind === 'GOAL') {
      return { key: 'GOAL', value: { title: cleanTitle, status: 'ACTIVE', priority } };
    }
    if (kind === 'REQUIREMENT') {
      return {
        key: 'REQUIREMENT',
        value: {
          description: cleanTitle,
          status: 'UNSATISFIED',
          hardness,
          targetActionId,
          ...(resolutionActionId ? { resolutionActionId } : {}),
        },
      };
    }
    if (kind === 'CONSTRAINT') {
      return {
        key: 'CONSTRAINT',
        value: {
          constraintType,
          description: cleanTitle,
          status: 'ACTIVE',
          targetActionIds: [targetActionId],
          ...(resolutionActionId ? { resolutionActionId } : {}),
        },
      };
    }
    if (kind === 'OBLIGATION') {
      return {
        key: 'OBLIGATION',
        value: {
          title: cleanTitle,
          status: 'ACTIVE',
          startAt: new Date(dateTime).toISOString(),
          ...(targetActionId ? { conflictActionIds: [targetActionId] } : {}),
          ...(resolutionActionId ? { resolutionActionId } : {}),
        },
      };
    }
    if (kind === 'DEADLINE') {
      return {
        key: 'DEADLINE',
        value: {
          title: cleanTitle,
          dueAt: new Date(dateTime).toISOString(),
          severity: deriveDeadlineSeverity(new Date(dateTime).toISOString()),
          targetActionId,
        },
      };
    }
    return {
      key: 'BLOCKER',
      value: {
        targetActionId,
        reasonCode: 'USER_CONFIRMED_BLOCKER',
        description: cleanTitle,
        active: true,
        ...(resolutionActionId ? { resolutionActionId } : {}),
      },
    };
  };

  const clearManual = () => {
    setTitle('');
    setDescription('');
    setTargetActionId('');
    setResolutionActionId('');
    setGoalId('');
    setDateTime('');
    setGuidedIntake(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mode === 'manual' && kind === 'OBLIGATION' && dayHasPassed(new Date(dateTime), new Date())) {
      setIsError(true);
      setMessage(PASSED);
      return;
    }
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      if (mode === 'paste') {
        const { facts, omittedCandidates } = await api.extract(text);
        await onCaptured();
        setText('');
        const savedMessage = facts.length === 0
          ? 'Nothing in that text looked like a step, a date, or something in your way. You can add one yourself.'
          : `${facts.length} Proposed ${facts.length === 1 ? 'Fact' : 'Facts'} ready for your review below.`;
        const omittedMessage = omittedCandidates > 0
          ? ` ${omittedCandidates} more could not be tied to a step. Add ${omittedCandidates === 1 ? 'it' : 'them'} yourself if ${omittedCandidates === 1 ? 'it matters' : 'they matter'}.`
          : '';
        setMessage(`${savedMessage}${omittedMessage}`);
      } else {
        const change = await saveFact(buildManualPayload());
        await onCaptured();
        clearManual();
        onSaved(change, kind === 'GOAL');
      }
    } catch (e) {
      if (e instanceof NotConfirmed) {
        await onCaptured();
        clearManual();
      }
      setIsError(true);
      setMessage(e instanceof Error ? e.message : 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-hairline bg-surface p-4 sm:p-6">
      <div
        role="tablist"
        aria-label="How to add facts"
        onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const nextMode =
            event.key === 'ArrowLeft' || event.key === 'Home' ? 'paste' : 'manual';
          setMode(nextMode);
          document.getElementById(`capture-tab-${nextMode}`)?.focus();
        }}
        className="flex gap-1 rounded-lg bg-raised p-1"
      >
        <TabButton
          id="capture-tab-paste"
          controls="capture-panel-paste"
          active={mode === 'paste'}
          onClick={() => setMode('paste')}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Paste a document
        </TabButton>
        <TabButton
          id="capture-tab-manual"
          controls="capture-panel-manual"
          active={mode === 'manual'}
          onClick={() => setMode('manual')}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add it yourself
        </TabButton>
      </div>

      {mode === 'paste' ? (
        <div
          id="capture-panel-paste"
          role="tabpanel"
          aria-labelledby="capture-tab-paste"
        >
          <label htmlFor="capture-text" className="mt-4 block text-sm text-ink-soft">
            Paste a job offer, housing letter, or supervision schedule. Pathfinder finds the Facts in
            it for you to review.
          </label>
          <p id="capture-text-note" className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
            Your text goes to an AI service to be read. Take out your Social Security number first.
          </p>
          <textarea
            id="capture-text"
            aria-describedby="capture-text-note"
            value={text}
            onChange={e => setText(e.target.value)}
            rows={5}
            maxLength={5000}
            placeholder="Paste the document text here…"
            className="mt-3 w-full resize-none rounded-xl border border-field bg-paper px-4 py-3 text-base sm:text-sm leading-relaxed placeholder:text-ink-faint focus:border-spruce"
          />
        </div>
      ) : (
        <div
          id="capture-panel-manual"
          role="tabpanel"
          aria-labelledby="capture-tab-manual"
          className="mt-4 space-y-3"
        >
          {guidedIntake && (
            <div className="rounded-xl bg-raised px-4 py-3">
              <p className="text-sm font-medium text-ink-soft">
                Step {manualStep} of 2
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {manualStep === 1 && 'Choose the kind of information you want to add.'}
                {manualStep === 2 && 'Say it in a few words.'}
              </p>
            </div>
          )}
          <div>
            <label htmlFor="manual-kind" className="block text-sm text-ink-soft">
              What are you adding?
            </label>
            <select
              id="manual-kind"
              value={kind}
              onChange={event => {
                setKind(event.target.value as ManualFactKind);
                setTargetActionId('');
                setResolutionActionId('');
                setDateTime('');
              }}
              className="min-h-11 mt-1.5 w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce"
            >
              {MANUAL_FACT_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[13px] text-ink-faint">
              {MANUAL_FACT_OPTIONS.find(option => option.value === kind)?.help}
            </p>
          </div>
          {guidedIntake && manualStep === 1 ? (
            <button
              type="button"
              onClick={() => setManualStep(2)}
              className="min-h-11 rounded-lg bg-spruce px-4 py-2 text-sm font-medium text-paper"
            >
              Continue
            </button>
          ) : (
            <>
          <div>
            <label htmlFor="manual-title" className="block text-sm text-ink-soft">
              {kind === 'ACTION' ? 'What needs to happen?' : kind === 'GOAL' ? 'What are you working toward?' : 'What is it?'}
            </label>
            <input
              id="manual-title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              maxLength={120}
              placeholder={kind === 'ACTION' ? 'Go to the housing interview' : undefined}
              className="min-h-11 mt-1.5 w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm placeholder:text-ink-faint focus:border-spruce"
            />
          </div>
          {kind === 'ACTION' && <div>
            <label htmlFor="manual-description" className="block text-sm text-ink-soft">
              More detail <span className="text-ink-faint">(optional)</span>
            </label>
            <input
              id="manual-description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Bring your ID"
              className="min-h-11 mt-1.5 w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm placeholder:text-ink-faint focus:border-spruce"
            />
          </div>}

          {kind === 'ACTION' && goalOptions.length > 0 && (
            <SelectFactReference id="manual-goal" label="Which goal does it help? (optional)" value={goalId} onChange={setGoalId} facts={goalOptions} />
          )}

          {needsTarget && (
            <SelectFactReference id="manual-target" label="Which step does it affect?" value={targetActionId} onChange={setTargetActionId} facts={actionOptions} required />
          )}

          {kind === 'OBLIGATION' && actionOptions.length > 0 && (
            <SelectFactReference id="manual-conflict" label="Which step does it get in the way of? (optional)" value={targetActionId} onChange={setTargetActionId} facts={actionOptions} />
          )}

          {['REQUIREMENT', 'CONSTRAINT', 'OBLIGATION', 'BLOCKER'].includes(kind) && actionOptions.length > 0 && (
            <SelectFactReference id="manual-resolution" label="Which step takes care of it? (optional)" value={resolutionActionId} onChange={setResolutionActionId} facts={actionOptions} />
          )}

          {needsTarget && actionOptions.length === 0 && (
            <p role="status" className="rounded-lg bg-raised px-3 py-2 text-[13px] leading-relaxed text-ink-soft">
              Add and confirm the step it affects first.
            </p>
          )}

          {kind === 'GOAL' && (
            <label htmlFor="manual-priority" className="block text-sm text-ink-soft">How much does it matter?
              <select id="manual-priority" value={priority} onChange={event => setPriority(Number(event.target.value))} className="min-h-11 mt-1.5 block w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce">
                {MATTERS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}

          {kind === 'REQUIREMENT' && (
            <label htmlFor="manual-hardness" className="block text-sm text-ink-soft">Does it have to happen first?
              <select id="manual-hardness" value={hardness} onChange={event => setHardness(event.target.value)} className="min-h-11 mt-1.5 block w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce">
                <option value="HARD">Yes</option><option value="SOFT">No, but it helps</option>
              </select>
            </label>
          )}

          {kind === 'CONSTRAINT' && (
            <label htmlFor="manual-constraint-type" className="block text-sm text-ink-soft">What kind of limit?
              <select id="manual-constraint-type" value={constraintType} onChange={event => setConstraintType(event.target.value)} className="min-h-11 mt-1.5 block w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce">
                {Object.entries(CONSTRAINT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}

          {kind === 'DEADLINE' && dateTime && (
            <p className="rounded-lg bg-raised px-3 py-2 text-[13px] leading-relaxed text-ink-soft">
              Pathfinder works out how urgent it is from the date.
            </p>
          )}

          {needsDate && (
            <label htmlFor="manual-date-time" className="block text-sm text-ink-soft">
              {kind === 'DEADLINE' ? 'Due date and time' : 'Start date and time'}
              <input id="manual-date-time" type="datetime-local" value={dateTime} onChange={event => setDateTime(event.target.value)} className="min-h-11 mt-1.5 block w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce" />
            </label>
          )}
            </>
          )}
        </div>
      )}

      {(mode === 'paste' || !guidedIntake || manualStep === 2) && (
      <div className="mt-4 flex flex-col sm:items-end">
        <button
          type="submit"
          disabled={busy || (mode === 'paste' ? !text.trim() : !title.trim() || (needsTarget && !targetActionId) || (needsDate && !dateTime))}
          className="min-h-11 inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {mode === 'paste' ? 'Reading…' : 'Adding…'}
            </>
          ) : mode === 'paste' ? (
            'Find Facts in this text'
          ) : (
            'Add it'
          )}
        </button>
      </div>
      )}

      {message && (
        <p
          role={isError ? 'alert' : 'status'}
          className={cn(
            'mt-4 rounded-lg px-4 py-3 text-sm',
            isError ? 'bg-brick-soft text-brick' : 'bg-raised text-ink-soft'
          )}
        >
          {message}
        </p>
      )}
    </form>
  );
}

function SelectFactReference({
  id,
  label,
  value,
  onChange,
  facts,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  facts: FactRecord[];
  required?: boolean;
}) {
  return (
    <label htmlFor={id} className="block text-sm text-ink-soft">
      {label}
      <select
        id={id}
        value={value}
        required={required}
        onChange={event => onChange(event.target.value)}
        className="min-h-11 mt-1.5 block w-full rounded-xl border border-field bg-paper px-4 py-2.5 text-base sm:text-sm focus:border-spruce"
      >
        <option value="">{required ? 'Choose a step' : 'None selected'}</option>
        {facts.map(fact => (
          <option key={fact.id} value={fact.id}>{factTitle(fact)}</option>
        ))}
      </select>
    </label>
  );
}

function TabButton({
  id,
  controls,
  active,
  onClick,
  children,
}: {
  id: string;
  controls: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-controls={controls}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={onClick}
      className={cn(
        'flex flex-1 items-center justify-center gap-1.5 min-h-11 whitespace-nowrap rounded-md px-1.5 py-2 text-sm sm:px-3 transition-colors',
        active ? 'bg-surface font-medium text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
      )}
    >
      {children}
    </button>
  );
}
