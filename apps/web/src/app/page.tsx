import { auth } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { PublicHome } from '@/components/PublicHome';
import { TodayView } from '@/components/TodayView';
import { guideVisible, openGuides } from '@/lib/guide/visibility';

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user?.email) return <PublicHome guide={guideVisible()} />;
  return (
    <AppShell active="/" email={session.user.email}>
      <TodayView guides={openGuides()} />
    </AppShell>
  );
}
