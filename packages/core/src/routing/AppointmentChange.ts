import type { Fact, ObligationFactPayload } from '../domain/Fact';

/** An appointment added, taken off, renamed or moved. It is not a step, so no step moves with it. */
export interface AppointmentChange {
  title: string;
  previousTitle?: string;
  /** Absent when the appointment is new. */
  previousStart?: string;
  /** Absent when the appointment was taken off. */
  newStart?: string;
}

type Appointment = Pick<Fact, 'id'> & Pick<ObligationFactPayload['value'], 'title' | 'startAt'>;

function appointments(facts: Fact[]): Appointment[] {
  return facts
    .filter(fact => fact.payload.key === 'OBLIGATION' && fact.payload.value?.status === 'ACTIVE')
    .map(({ id, payload }) => ({ id, title: payload.value.title, startAt: payload.value.startAt }));
}

/** What changed among the Confirmed appointments around one confirmed change. */
export function appointmentChanges(before: Fact[], after: Fact[]): AppointmentChange[] {
  const was = appointments(before);
  const is = appointments(after);
  const gone = was.filter(item => !is.some(other => other.id === item.id));
  const added = is.filter(item => !was.some(other => other.id === item.id));

  // Confirming a correction replaces one Fact with another, so one out and one in is one appointment.
  if (gone.length === 1 && added.length === 1) {
    const [from] = gone;
    const [to] = added;
    if (from.title === to.title && from.startAt === to.startAt) return [];
    return [
      {
        title: to.title,
        ...(from.title !== to.title ? { previousTitle: from.title } : {}),
        previousStart: from.startAt,
        newStart: to.startAt,
      },
    ];
  }
  return [
    ...gone.map(item => ({ title: item.title, previousStart: item.startAt })),
    ...added.map(item => ({ title: item.title, newStart: item.startAt })),
  ];
}
