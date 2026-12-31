import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { PublicHome } from '@/components/PublicHome';
import { TodayView } from '@/components/TodayView';
import { guideVisible } from '@/lib/guide/visibility';

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user?.email) {
    if (guideVisible()) return <PublicHome />;
    redirect('/signin');
  }
  return (
    <AppShell active="/" email={session.user.email}>
      <TodayView guide={guideVisible()} />
    </AppShell>
  );
}
