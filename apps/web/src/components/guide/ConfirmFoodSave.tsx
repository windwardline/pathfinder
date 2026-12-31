'use client';

import type { FoodAnswers } from '@pathfinder/core';
import { previewFoodGuide } from '@/app/virginia-food/actions';
import { api } from '@/lib/client-api';
import { pendingFood } from '@/lib/food/pending';
import type { FoodResult } from '@/lib/food/result';
import { ConfirmSave, type SaveFlow } from './ConfirmSave';
import { FoodRoute, foodHeading } from './FoodRoute';

const PLACES = new Set(['apply-with-staff', 'ask-program', 'medicaid-inside']);

const FLOW: SaveFlow<FoodAnswers, FoodResult> = {
  guide: 'va-food',
  read: pendingFood.read,
  clear: pendingFood.clear,
  preview: previewFoodGuide,
  save: api.saveFoodGuide,
  heading: foodHeading,
  caution: result =>
    result.kind === 'route' && result.steps.some(step => PLACES.has(step.guide.stepKey))
      ? 'The words in these steps can show that you are in a program, or in prison or jail. Anyone who opens your account could read them.'
      : null,
  show: result => <FoodRoute result={result} />,
};

export function ConfirmFoodSave({ email }: { email: string }) {
  return <ConfirmSave email={email} flow={FLOW} />;
}
