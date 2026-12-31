'use client';

import type { GuideAnswers } from '@pathfinder/core';
import { previewGuide } from '@/app/virginia-id/actions';
import { api } from '@/lib/client-api';
import { clearPending, readPending } from '@/lib/guide/pending-answers';
import type { GuideResult } from '@/lib/guide/result';
import { ConfirmSave, type SaveFlow } from './ConfirmSave';
import { GuideRoute, resultHeading } from './GuideRoute';

const FLOW: SaveFlow<GuideAnswers, GuideResult> = {
  guide: 'va-id',
  read: readPending,
  clear: clearPending,
  preview: previewGuide,
  save: api.saveGuide,
  heading: resultHeading,
  show: result => <GuideRoute result={result} />,
};

export function ConfirmIdSave({ email }: { email: string }) {
  return <ConfirmSave email={email} flow={FLOW} />;
}
