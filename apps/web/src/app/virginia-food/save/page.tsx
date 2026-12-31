import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { ConfirmFoodSave } from '@/components/guide/ConfirmFoodSave';
import { signInPath } from '@/lib/after-sign-in';
import { GUIDES } from '@/lib/guide/guides';
import { foodGuideVisible } from '@/lib/guide/visibility';

const SAVE_PATH = GUIDES['va-food'].savePath;

export const metadata: Metadata = {
  title: 'Save your food route',
  robots: { index: false, follow: false },
};

export default async function SaveFoodPage() {
  const session = await auth();
  if (!foodGuideVisible()) notFound();
  if (!session?.user?.email) redirect(signInPath(SAVE_PATH));
  return (
    <AppShell active={SAVE_PATH} email={session.user.email}>
      <ConfirmFoodSave email={session.user.email} />
    </AppShell>
  );
}
