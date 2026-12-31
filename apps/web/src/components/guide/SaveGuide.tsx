'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { GuideAnswers } from '@pathfinder/core';
import { SAVE_GUIDE_PATH, signInPath } from '@/lib/after-sign-in';
import { storePending } from '@/lib/guide/pending-answers';

/** Keeps the answers on this device and moves on to sign-in, which skips itself if signed in. */
export function SaveGuide({ answers }: { answers: GuideAnswers }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const save = () => {
    try {
      storePending(window.localStorage, answers, Date.now());
    } catch {
      setFailed(true);
      return;
    }
    router.push(signInPath(SAVE_GUIDE_PATH));
  };

  return (
    <div className="needs-js rounded-xl bg-spruce-soft px-4 py-4 sm:px-6">
      <h3 className="font-serif text-lg text-spruce-ink">Come back to this route later</h3>
      <p className="mt-1 max-w-xl text-sm leading-relaxed">
        Save it with your email. You can mark each step done and see what comes next. On a shared
        computer, sign out when you finish.
      </p>
      <button
        type="button"
        onClick={save}
        className="mt-3 min-h-11 rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
      >
        Save my route
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm font-medium text-brick">
          This browser blocked saving. Print the route, or try another browser.
        </p>
      )}
    </div>
  );
}
