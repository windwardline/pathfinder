import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { FoodForm } from '@/components/guide/FoodForm';
import { FoodToday } from '@/components/guide/FoodToday';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { foodText } from '@/lib/food/copy';
import { foodGuideVisible } from '@/lib/guide/visibility';
import { hasSessionCookie } from '@/lib/session-cookie';
import { SITE_ORIGIN } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Get SNAP food benefits in Virginia after prison or jail',
  description:
    'How to apply for SNAP the day you get home, with no ID, and what to do next to keep it.',
  alternates: { canonical: `${SITE_ORIGIN}/virginia-food` },
};

export default async function VirginiaFoodPage() {
  await connection();
  if (!foodGuideVisible()) notFound();
  const signedIn = hasSessionCookie((await cookies()).getAll());
  return (
    <PublicFrame signedIn={signedIn}>
      <h1 className="guide-intro font-serif text-3xl leading-tight sm:text-4xl">{foodText.title}</h1>
      <p className="guide-intro mt-3 max-w-xl text-[15px] leading-relaxed">{foodText.intro}</p>
      <p className="guide-intro mb-6 mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">{foodText.privacy}</p>
      <FoodToday />
      <FoodForm signedIn={signedIn} />
    </PublicFrame>
  );
}
