'use client';

import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { api } from '@/lib/client-api';
import { clearAllPending } from '@/lib/guide/pending-age';

export function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount();
      clearAllPending(window.localStorage);
      window.location.assign('/signin?deleted=1');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Account deletion could not be completed.');
      setBusy(false);
    }
  };

  return (
    <section className="py-6">
      <h2 className="font-serif text-xl">Delete account</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
        This removes your account, your Facts, your Route, and its history for good.
        This cannot be undone.
      </p>
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="min-h-11 mt-4 inline-flex items-center gap-2 rounded-lg border border-brick/40 px-4 py-2.5 text-sm text-brick hover:bg-brick-soft"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Start account deletion
        </button>
      ) : (
        <div className="mt-4 rounded-xl bg-raised p-4">
          <label htmlFor="delete-confirmation" className="block text-sm text-ink-soft">
            Type <strong className="font-medium text-ink">DELETE MY ACCOUNT</strong> to confirm.
          </label>
          <input
            id="delete-confirmation"
            value={confirmation}
            onChange={event => setConfirmation(event.target.value)}
            autoComplete="off"
            autoFocus
            className="min-h-11 mt-2 w-full rounded-lg border border-field bg-paper px-3 py-2 text-base sm:text-sm focus:border-brick"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={deleteAccount}
              disabled={busy || confirmation.trim().toUpperCase() !== 'DELETE MY ACCOUNT'}
              className="min-h-11 inline-flex items-center gap-2 rounded-lg bg-brick px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Permanently delete account
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setConfirmation('');
                setError(null);
              }}
              disabled={busy}
              className="min-h-11 rounded-lg px-4 py-2.5 text-sm text-ink-soft hover:bg-surface disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-brick">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
