'use client';

import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '@/lib/client-api';
import {
  DEMONSTRATION_SCENARIO_CATALOG,
  DemonstrationScenarioId,
} from '@/lib/demo-scenario-catalog';

/** User-controlled reset surface for fictional evaluation data. */
export function DemonstrationScenarioPanel({ replaces }: { replaces: boolean }) {
  const [scenarioId, setScenarioId] = useState<DemonstrationScenarioId>('SD-001');
  const scenarioIdRef = useRef<DemonstrationScenarioId>('SD-001');
  const [confirmed, setConfirmed] = useState(!replaces);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const person = DEMONSTRATION_SCENARIO_CATALOG.find(item => item.id === scenarioId)!;

  const replace = async () => {
    const selectedScenarioId = scenarioIdRef.current;
    setBusy(true);
    setError(null);
    try {
      await api.seedDemo(selectedScenarioId, true);
      // A query marker forces a fresh document request instead of allowing a
      // prefetched App Router response to show the Route that was just replaced.
      window.location.assign(`/?demonstration=${selectedScenarioId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'It could not be loaded. Please try again.');
      setBusy(false);
    }
  };

  return (
    <section className="py-6">
      <h2 className="font-serif text-xl">Try a made-up person</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
        See a full Route and change it. None of it is about a real person.
      </p>

      <label htmlFor="account-demonstration-scenario" className="mt-5 block text-[13px] font-medium text-ink-soft">
        Someone who…
      </label>
      <select
        id="account-demonstration-scenario"
        value={scenarioId}
        onChange={event => {
          const nextScenarioId = event.target.value as DemonstrationScenarioId;
          scenarioIdRef.current = nextScenarioId;
          setScenarioId(nextScenarioId);
          setConfirmed(!replaces);
        }}
        className="min-h-11 mt-1.5 w-full rounded-lg border border-field bg-paper px-3 py-2.5 text-base sm:text-sm focus:border-spruce"
      >
        {DEMONSTRATION_SCENARIO_CATALOG.map(item => (
          <option key={item.id} value={item.id}>
            {item.title}
          </option>
        ))}
      </select>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{person.about}</p>

      {replaces && <label className="mt-2 flex min-h-11 items-start gap-2.5 py-2.5 text-sm leading-relaxed text-ink-soft">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={event => setConfirmed(event.target.checked)}
          className="mt-0.5 h-4.5 w-4.5 shrink-0 rounded border-hairline accent-spruce"
        />
        <span>Replace what is on my Route now with this made-up person.</span>
      </label>}

      <button
        onClick={replace}
        disabled={!confirmed || busy}
        className="min-h-11 mt-4 inline-flex items-center gap-2 rounded-lg bg-spruce px-4 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Show me their Route
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-brick">{error}</p>}
    </section>
  );
}
