import Link from 'next/link';
import { Compass } from 'lucide-react';
import { guideVisible } from '@/lib/guide/visibility';

export const metadata = { title: 'Privacy and trust' };

export default function PrivacyPage() {
  return (
    <main id="main-content" className="min-h-dvh bg-paper px-4 py-5 sm:px-6 md:py-20">
      <article className="mx-auto max-w-2xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-spruce">
          <Compass className="h-5 w-5" aria-hidden="true" />
          <span className="font-serif text-xl text-ink">Pathfinder</span>
        </Link>
        <p className="mt-6 text-xs font-medium md:mt-12 uppercase tracking-widest text-ink-faint">Privacy and trust</p>
        <h1 className="mt-2 font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">Your Route begins with your control.</h1>
        <p className="mt-4 text-[15px] leading-relaxed md:text-base text-ink-soft">
          Pathfinder is built for people navigating reentry after incarceration. It helps organize
          confirmed circumstances into an explainable Route; it does not make legal determinations,
          score personal risk, or give hidden access to authorities or organizations.
        </p>

        <div className="mt-8 space-y-7 text-sm md:mt-12 md:space-y-10 leading-relaxed text-ink-soft">
          <section>
            <h2 className="font-serif text-2xl text-ink">What Pathfinder keeps</h2>
            <p className="mt-3">
              Pathfinder stores your account email, the Facts you enter or confirm, their
              Provenance, and the Route Versions needed to explain changes over time. It collects
              only information used to build, explain, update, export, or protect your Route.
            </p>
          </section>
          {guideVisible() && (
            <section>
              <h2 className="font-serif text-2xl text-ink">The Virginia ID guide</h2>
              <p className="mt-3">
                You can use the guide without an account. Your answers are sent to our server to work
                out your route. We do not save them or write them to a log. If you choose to save
                your route, this browser keeps your answers while you sign in. They are erased when you
                save or sign out. If you do neither, they stop working after 24 hours and are
                erased the next time this browser opens Pathfinder. When you save, the steps go
                into your account.
              </p>
            </section>
          )}
          <section>
            <h2 className="font-serif text-2xl text-ink">How AI is bounded</h2>
            <p className="mt-3">
              Text you paste is sent to the configured extraction provider to identify candidate
              Facts. Extracted source excerpts may be retained as Provenance. Every result begins
              as a Proposed Fact: AI cannot confirm it, prioritize it, or order your Route.
            </p>
          </section>
          <section>
            <h2 className="font-serif text-2xl text-ink">What you control</h2>
            <p className="mt-3">
              You decide which Proposed Facts become Confirmed Facts. From Account, you can export
              your data, replace it with a clearly labeled fictional demonstration, or permanently
              delete your account and active sessions. Pathfinder does not disclose your Route to
              employers, service organizations, or public agencies. Text is sent to the configured
              extraction provider only when you choose to paste it for AI-assisted extraction.
            </p>
          </section>
          <section>
            <h2 className="font-serif text-2xl text-ink">Security reports</h2>
            <p className="mt-3">
              Report security concerns privately through the repository&apos;s GitHub Security
              Advisory workflow. Never place credentials, personal information, or participant
              records in a public issue.
            </p>
          </section>
        </div>

        <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-spruce px-5 py-3 text-sm font-medium text-paper">
          Back to Pathfinder
        </Link>
      </article>
    </main>
  );
}
