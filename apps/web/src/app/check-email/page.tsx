import { PublicFrame } from '@/components/guide/PublicFrame';

export const metadata = { title: 'Check your email' };

export default function CheckEmailPage() {
  return (
    <PublicFrame>
      <div className="max-w-md">
        <h1 className="font-serif text-[1.75rem] leading-tight sm:text-4xl">Check your email</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          We sent you a sign-in link. It works for 15 minutes. If it does not come in a few minutes,
          look in your spam folder.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          Open it in this browser. If your mail app opens its own window, copy the link and paste it
          here.
        </p>
        <a
          href="/signin"
          className="mt-3 inline-flex min-h-11 items-center text-sm text-spruce underline underline-offset-2"
        >
          Use a different email
        </a>
      </div>
    </PublicFrame>
  );
}
