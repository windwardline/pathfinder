'use client';

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="font-serif text-3xl">Something went wrong</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
        The page did not load. Nothing you saved was changed.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-5 min-h-11 rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
      >
        Try again
      </button>
    </main>
  );
}
