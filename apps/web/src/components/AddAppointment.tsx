'use client';

import { useState } from 'react';
import Link from 'next/link';
import { addAppointment } from '@/lib/appointments';
import type { RouteObligation } from '@/lib/client-api';
import { keepFocus } from '@/lib/focus';
import { obligationsThisWeek } from '@/lib/obligations';
import { AppointmentForm } from './AppointmentForm';

/** Adds an appointment from Today. */
export function AddAppointment({
  appointments,
  onSaved,
}: {
  appointments: RouteObligation[];
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<{ id: string; soon: boolean } | null>(null);
  // Changed or taken off since: the message no longer describes it.
  const current = saved && appointments.some(item => item.id === saved.id) ? saved : null;

  const close = () => {
    setOpen(false);
    keepFocus('add-appointment');
  };

  const save = async (title: string, when: Date) => {
    const id = await addAppointment(title, when);
    await onSaved();
    const shown = obligationsThisWeek(
      [{ id, title, startAt: when.toISOString(), endAt: null }],
      new Date()
    );
    setSaved({ id, soon: shown.length > 0 });
    close();
  };

  return (
    <div className="mt-6 print:hidden">
      {!open && (
        <button
          type="button"
          id="add-appointment"
          onClick={() => {
            setOpen(true);
            setSaved(null);
          }}
          className="min-h-11 text-sm text-spruce underline underline-offset-2"
        >
          Add an appointment
        </button>
      )}
      <p role="status" className="text-sm text-ink-soft">
        {current?.soon && 'Saved. It is at the top of this page.'}
        {current && !current.soon && (
          <>
            Saved. It is on your{' '}
            <Link href="/route" className="inline-block py-3 text-spruce underline underline-offset-2">
              Route page
            </Link>{' '}
            and will show here the week before.
          </>
        )}
      </p>
      {open && (
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <AppointmentForm save={save} onCancel={close} />
        </div>
      )}
    </div>
  );
}
