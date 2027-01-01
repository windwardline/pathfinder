import { auth, signOut } from '@/auth';
import { SignOutSubmit } from '@/components/SignOutSubmit';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { ExportDataButton } from '@/components/ExportDataButton';
import { DeleteAccountSection } from '@/components/DeleteAccountSection';
import { DemonstrationScenarioPanel } from '@/components/DemonstrationScenarioPanel';
import { ThemeLamp } from '@/components/ThemeLamp';
import { db, facts } from '@pathfinder/core';
import { eq } from 'drizzle-orm';
import { isDemonstration } from '@/lib/demonstration';
import Link from 'next/link';

export const metadata = { title: 'Account' };

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect('/signin');
  }

  const userId = session.user.id!;
  const [[anyFact], demonstration] = await Promise.all([
    db.select({ id: facts.id }).from(facts).where(eq(facts.userId, userId)).limit(1),
    isDemonstration(userId),
  ]);

  return (
    <AppShell active="/account" email={session.user.email}>
      <header className="mb-5 md:mb-8">
        <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">
          Your account
        </h1>
      </header>

      <div className="max-w-2xl divide-y divide-hairline border-t border-hairline">
        <section className="py-6">
          <h2 className="font-serif text-xl">Signed in as</h2>
          <p className="mt-1 text-sm text-ink-soft [overflow-wrap:anywhere]">{session.user.email}</p>
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/signin' });
            }}
            className="mt-4"
          >
            <SignOutSubmit className="min-h-11 rounded-lg border border-hairline px-4 py-2.5 text-sm text-ink transition-colors hover:bg-raised" />
          </form>
        </section>

        <section className="py-6">
          <h2 className="font-serif text-xl">Privacy</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
            <li>Your facts, Route, and history belong to you and are visible only to you.</li>
            <li>Your Route is not disclosed to employers, service organizations, or public agencies.</li>
            <li>
              AI proposes Facts from text you paste. It never confirms a Fact or orders your Route, and
              it receives only the text you choose to send.
            </li>
            <li>Each Fact on your Route shows where it came from.</li>
          </ul>
          <Link href="/privacy" className="mt-2 inline-flex min-h-11 items-center text-sm text-spruce underline-offset-2 hover:underline">
            Read the full privacy and trust notice
          </Link>
        </section>

        <section className="py-6">
          <h2 className="font-serif text-xl">Download your data</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            Download your Confirmed and Proposed Facts, your current Route, and your Route
            History as a data file (JSON).
          </p>
          <div className="mt-4">
            <ExportDataButton />
          </div>
        </section>

        <section className="py-6 md:hidden">
          <h2 className="font-serif text-xl">Colors</h2>
          <ThemeLamp className="-ml-2 mt-1" />
        </section>

        {/* Loading one replaces everything, so a real Route never shows the offer. */}
        {(!anyFact || demonstration) && <DemonstrationScenarioPanel replaces={Boolean(anyFact)} />}

        <DeleteAccountSection />
      </div>
    </AppShell>
  );
}
