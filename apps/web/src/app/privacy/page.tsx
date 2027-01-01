import { cookies } from 'next/headers';
import { PublicFrame } from '@/components/guide/PublicFrame';
import { openGuides } from '@/lib/guide/visibility';
import { hasSessionCookie } from '@/lib/session-cookie';
import { OWNER } from '@/lib/site';

export const metadata = { title: 'Privacy and trust' };

const GUIDE_HEADINGS = { 'va-food': 'The Virginia food guide', 'va-id': 'The Virginia ID guide' };

export default async function PrivacyPage() {
  const guides = openGuides();
  const food = guides.includes('va-food');
  return (
    <PublicFrame signedIn={hasSessionCookie((await cookies()).getAll())}>
      <article className="max-w-2xl">
        <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">What Pathfinder keeps, and what you control</h1>
        <p className="mt-4 text-[15px] leading-relaxed md:text-base text-ink-soft">
          Pathfinder is for people home from prison or jail. It puts your next steps in order and
          says why. It does not give legal advice, score you, or let anyone else look at your
          account.
        </p>

        <div className="mt-8 space-y-7 text-sm md:mt-12 md:space-y-10 leading-relaxed text-ink-soft">
          <section>
            <h2 className="font-serif text-2xl text-ink">What we keep</h2>
            <p className="mt-3">
              Your email address, what you add, where each item came from, and earlier versions of
              your Route, so you can see what changed. We use it only to run Pathfinder for you.
            </p>
          </section>
          {guides.length > 0 && (
            <section>
              <h2 className="font-serif text-2xl text-ink">
                {guides.length === 1
                  ? GUIDE_HEADINGS[guides[0]]
                  : 'The Virginia food guide and the Virginia ID guide'}
              </h2>
              <p className="mt-3">
                You can use {guides.length === 1 ? 'the guide' : 'both guides'} without an account.
                Your answers are sent to our server to work out your route. We do not save them or write them to a log. If you choose to save
                your route, this browser keeps your answers while you sign in, and remembers for a day which
                route you were saving. Your answers are erased when you save or sign out. If you do neither, they stop working after 24 hours and are
                erased the next time this browser opens Pathfinder. When you save, the steps go
                into your account.
              </p>
              {food && (
                <p className="mt-3">
                  The food guide asks whether you are a U.S. citizen, where you are staying, how tight
                  money is this month, which papers you have, and whether you know your Social
                  Security number. It never asks for the number. If you save that route, the words in
                  its steps can show that you are in a program, or in prison or jail.
                </p>
              )}
            </section>
          )}
          <section>
            <h2 className="font-serif text-2xl text-ink">When you paste text</h2>
            <p className="mt-3">
              You can paste a letter or notice and let AI pick out the steps in it. That text is
              sent to Groq, the AI company we use, only when you choose to do this. We may keep
              the sentence a step came from, so you can check it. Nothing AI finds counts until
              you confirm it, and AI never decides the order of your Route.
            </p>
          </section>
          <section>
            <h2 className="font-serif text-2xl text-ink">What you can do</h2>
            <p className="mt-3">
              You decide what goes on your Route. In Account you can download your
              data, or delete your account for good. We keep one record that an account was
              deleted. It has no name, email, or steps in it. We do not share your Route with
              employers, service organizations, or public agencies.
            </p>
          </section>
          <section>
            <h2 className="font-serif text-2xl text-ink">Who runs Pathfinder</h2>
            <p className="mt-3">
              {OWNER.name}. It is not a government agency. For a question or a mistake in a guide,
              write from the contact page. Leave out anything private.
            </p>
            <a
              href={OWNER.contact}
              className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
            >
              Contact {OWNER.name}
            </a>
          </section>
          <section>
            <h2 className="font-serif text-2xl text-ink">Found a security problem?</h2>
            <p className="mt-3">
              Report it privately. Only the people who run Pathfinder can see it. You need a free
              GitHub account. Leave out passwords and anyone’s personal details.
            </p>
            <a
              href="https://github.com/windwardline/pathfinder/security/advisories/new"
              className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
            >
              Report a security problem
            </a>
          </section>
        </div>

      </article>
    </PublicFrame>
  );
}
