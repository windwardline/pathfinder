import Link from 'next/link';
import { Compass } from 'lucide-react';
import { guideText } from '@/lib/guide/copy';
import { OWNER } from '@/lib/site';

/** The frame for pages anyone can open. It reads no session. */
export function PublicFrame({
  children,
  signedIn = false,
  wide = false,
  account = true,
}: {
  children: React.ReactNode;
  /** From `hasSessionCookie`: changes the link's wording only. */
  signedIn?: boolean;
  /** Room for a second column on a large screen. */
  wide?: boolean;
  /** Off where the link would lead nowhere useful, or might say the wrong thing. */
  account?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-paper px-4 sm:px-6">
      <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
        <header className="public-chrome flex items-center justify-between py-3 sm:py-5">
          <Link href="/" className="flex min-h-11 items-center gap-2">
            <Compass className="h-5 w-5 text-spruce" aria-hidden="true" />
            <span className="font-serif text-xl">Pathfinder</span>
          </Link>
          {account && (
            <Link
              href={signedIn ? '/' : '/signin'}
              className="flex min-h-11 items-center px-2 text-sm text-spruce underline-offset-2 hover:underline"
            >
              {signedIn ? 'Your Route' : 'Sign in'}
            </Link>
          )}
        </header>
        <main id="main-content" className="pb-10 pt-4 sm:pt-8">
          {children}
        </main>
        <footer className="border-t border-hairline py-5 text-[13px] leading-relaxed text-ink-soft">
          <p>{guideText.disclaimer}</p>
          <p className="public-chrome mt-1 flex flex-wrap items-center gap-x-5">
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
            >
              Privacy and trust
            </Link>
            <span>
              Made by{' '}
              <a
                href={OWNER.site}
                className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
              >
                {OWNER.name}
              </a>
            </span>
            <span>
              <a
                href={OWNER.mailto}
                className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
              >
                Questions? Write to us
              </a>
            </span>
          </p>
        </footer>
      </div>
    </div>
  );
}
