'use client';

import { useState } from 'react';
import { api, type RerouteRecord } from './client-api';
import { keepFocus } from './focus';

/** Marks steps done or not done, and holds what changed so the screen can say so. */
export function useActionStatus(refresh: () => Promise<void>) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reroute, setReroute] = useState<RerouteRecord | null>(null);
  const [undoId, setUndoId] = useState<string | null>(null);

  const run = async (
    actionId: string,
    change: typeof api.completeAction,
    problem: string,
    after: (reroute: RerouteRecord) => void
  ) => {
    setBusy(actionId);
    setError(null);
    try {
      const result = await change(actionId);
      await refresh();
      if (result.reroute) after(result.reroute);
    } catch (e) {
      setError(e instanceof Error ? e.message : problem);
    } finally {
      setBusy(null);
      keepFocus();
    }
  };

  const reopen = (actionId: string, quiet = false) =>
    run(actionId, api.reopenAction, 'The step could not be put back.', result => {
      if (!quiet) setReroute(result);
      setUndoId(null);
    });

  return {
    busy,
    error,
    reroute,
    complete: (actionId: string) =>
      run(actionId, api.completeAction, 'The step could not be marked done.', result => {
        setReroute(result);
        setUndoId(actionId);
      }),
    reopen,
    close: () => setReroute(null),
    undo: undoId
      ? () => {
          setReroute(null);
          void reopen(undoId, true);
        }
      : undefined,
  };
}
