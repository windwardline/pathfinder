import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { ConfirmIdSave } from '@/components/guide/ConfirmIdSave';
import { signInPath } from '@/lib/after-sign-in';
import { GUIDES } from '@/lib/guide/guides';
import { guideVisible } from '@/lib/guide/visibility';

const SAVE_PATH = GUIDES['va-id'].savePath;

export const metadata: Metadata = {
  title: 'Save your ID route',
  robots: { index: false, follow: false },
};

export default async function SaveGuidePage() {
  const session = await auth();
  if (!guideVisible()) notFound();
  if (!session?.user?.email) redirect(signInPath(SAVE_PATH));
  return (
    <AppShell active={SAVE_PATH} email={session.user.email}>
      <ConfirmIdSave email={session.user.email} />
    </AppShell>
  );
}
