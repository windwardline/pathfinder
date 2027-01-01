import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { GuideDocuments } from '@/components/guide/GuideDocuments';
import { GuideForm } from '@/components/guide/GuideForm';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { guideText } from '@/lib/guide/copy';
import { foodGuideVisible, guideVisible } from '@/lib/guide/visibility';
import { hasSessionCookie } from '@/lib/session-cookie';
import { SITE_ORIGIN } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Get a Virginia ID after prison or jail',
  description:
    'What to bring, what it costs, and what to do first to get a Virginia ID card after release, even with no birth certificate.',
  alternates: { canonical: `${SITE_ORIGIN}/virginia-id` },
};

export default async function VirginiaIdPage() {
  await connection();
  if (!guideVisible()) notFound();
  const signedIn = hasSessionCookie((await cookies()).getAll());
  return (
    <PublicFrame signedIn={signedIn}>
      <h1 className="guide-intro font-serif text-3xl leading-tight sm:text-4xl">{guideText.title}</h1>
      <p className="guide-intro mt-3 max-w-xl text-[15px] leading-relaxed">{guideText.intro}</p>
      <p className="guide-intro mb-8 mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">{guideText.privacy}</p>
      <GuideForm foodOpen={foodGuideVisible()} signedIn={signedIn} />
      <GuideDocuments />
    </PublicFrame>
  );
}
