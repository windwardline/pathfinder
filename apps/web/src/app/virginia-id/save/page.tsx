import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { ConfirmSave } from '@/components/guide/ConfirmSave';
import { SAVE_GUIDE_PATH, signInPath } from '@/lib/after-sign-in';
import { guideVisible } from '@/lib/guide/visibility';

export const metadata: Metadata = {
  title: 'Save your ID route',
  robots: { index: false, follow: false },
};

export default async function SaveGuidePage() {
  const session = await auth();
  if (!guideVisible()) notFound();
  if (!session?.user?.email) redirect(signInPath(SAVE_GUIDE_PATH));
  return (
    <AppShell active={SAVE_GUIDE_PATH} email={session.user.email}>
      <ConfirmSave email={session.user.email} />
    </AppShell>
  );
}
