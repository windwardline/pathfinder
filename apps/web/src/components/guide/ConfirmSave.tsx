'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { GuideId } from '@pathfinder/core';
import { ApiError } from '@/lib/client-api';
import { GUIDES } from '@/lib/guide/guides';

/** What differs between guides. Define it outside a component, so it never changes. */
export interface SaveFlow<Answers, Result extends { kind: string }> {
  guide: GuideId;
  read: (storage: Storage, now: number) => Answers | null;
  clear: (storage: Storage) => void;
  preview: (answers: Answers) => Promise<Result | null>;
  save: (answers: Answers, replaceExisting: boolean) => Promise<unknown>;
  heading: (result: Result) => string;
  /** Something to know before the route is saved, when it applies. */
  caution?: (result: Result) => string | null;
  show: (result: Result) => React.ReactNode;
}

type View<Answers, Result> =
  | { status: 'loading' | 'nothing' | 'deleted' | 'failed' }
  | { status: 'ready'; answers: Answers; result: Result };

const button = 'min-h-11 rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-60';
const primary = `${button} bg-spruce text-paper hover:opacity-90`;
const quiet = `${button} border border-hairline bg-surface hover:bg-raised`;

/** Shows the route kept on this device and saves it only when the person says so. */
export function ConfirmSave<Answers, Result extends { kind: string }>({
  email,
  flow,
}: {
  email: string;
  flow: SaveFlow<Answers, Result>;
}) {
  const { path, noun } = GUIDES[flow.guide];
  const router = useRouter();
  const [view, setView] = useState<View<Answers, Result>>({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const replaceRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let current = true;
    const load = async (): Promise<View<Answers, Result>> => {
      const answers = flow.read(window.localStorage, Date.now());
      if (!answers) return { status: 'nothing' };
      const result = await flow.preview(answers);
      return result ? { status: 'ready', answers, result } : { status: 'nothing' };
    };
    load()
      .catch((): View<Answers, Result> => ({ status: 'failed' }))
      .then(next => current && setView(next));
    return () => {
      current = false;
    };
  }, [flow]);

  useEffect(() => {
    if (replacing) replaceRef.current?.focus();
  }, [replacing]);

  const save = async (answers: Answers, replaceExisting: boolean) => {
    setSaving(true);
    setError(null);
    try {
      await flow.save(answers, replaceExisting);
      flow.clear(window.localStorage);
      router.push('/');
    } catch (e) {
      setSaving(false);
      if (e instanceof ApiError && e.code === 'GUIDE_EXISTS') setReplacing(true);
      else setError(e instanceof Error ? e.message : 'Your route could not be saved. Try again.');
    }
  };
  const keepOld = () => {
    flow.clear(window.localStorage);
    router.push('/');
  };
  const discard = () => {
    flow.clear(window.localStorage);
    setView({ status: 'deleted' });
  };

  if (view.status === 'loading') return <p role="status">Loading your route…</p>;
  if (view.status === 'failed') {
    return (
      <Message title="Your route did not load">
        <button type="button" onClick={() => window.location.reload()} className={primary}>
          Try again
        </button>
      </Message>
    );
  }
  if (view.status !== 'ready') {
    return (
      <Message title={view.status === 'deleted' ? 'Deleted from this device' : 'Nothing to save here'}>
        {view.status === 'nothing' && (
          <p className="text-sm leading-relaxed">
            Your answers are on the device where you started. Open your sign-in link there, or answer
            the questions again here.
          </p>
        )}
        <Link href={path} className={`${primary} mt-4 inline-flex items-center`}>
          Go to the {noun} guide
        </Link>
      </Message>
    );
  }

  const canSave = view.result.kind === 'route';
  const caution = canSave && flow.caution?.(view.result);
  return (
    <>
      <h1 className="font-serif text-3xl leading-tight">
        {canSave ? 'Save this route?' : flow.heading(view.result)}
      </h1>
      {canSave && (
        <p className="mt-2 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
          It will be saved to {email}. On a shared computer, sign out when you finish.
        </p>
      )}
      {caution && (
        <p className="mt-3 rounded-lg bg-amber-soft px-4 py-3 text-sm leading-relaxed">{caution}</p>
      )}
      <div className="mt-5">
        {replacing ? (
          <section aria-labelledby="replace" className="rounded-xl bg-amber-soft px-4 py-4 sm:px-6">
            <h2 id="replace" ref={replaceRef} tabIndex={-1} className="font-serif text-xl">
              Replace your saved {noun} route?
            </h2>
            <p className="mt-1 text-sm leading-relaxed">
              You already have one. Steps you finished stay marked done, and everything you added
              yourself stays.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => save(view.answers, true)}
                className={primary}
              >
                {saving ? 'Saving…' : 'Replace it'}
              </button>
              <button type="button" disabled={saving} onClick={keepOld} className={quiet}>
                Keep the old one
              </button>
            </div>
          </section>
        ) : (
          <div className="flex flex-wrap gap-2">
            {canSave && (
              <button
                type="button"
                disabled={saving}
                onClick={() => save(view.answers, false)}
                className={primary}
              >
                {saving ? 'Saving…' : 'Save this route'}
              </button>
            )}
            <button type="button" disabled={saving} onClick={discard} className={quiet}>
              Not mine, delete it
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-brick-soft px-4 py-3 text-sm text-brick">
            {error}
          </p>
        )}
      </div>
      <div className="mt-6">
        {flow.show(view.result)}
      </div>
    </>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="mb-3 font-serif text-3xl leading-tight">{title}</h1>
      {children}
    </>
  );
}
