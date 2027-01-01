'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { GuideId } from '@pathfinder/core';
import { signInPath } from '@/lib/after-sign-in';
import { GUIDES } from '@/lib/guide/guides';

/** Keeps the answers on this device and moves on to sign-in, which skips itself if signed in. */
export function SaveGuide({
  guide,
  keep,
  signedIn = false,
}: {
  guide: GuideId;
  keep: () => void;
  signedIn?: boolean;
}) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const save = () => {
    try {
      keep();
    } catch {
      setFailed(true);
      return;
    }
    router.push(signInPath(GUIDES[guide].savePath));
  };

  return (
    <div id="save-route" className="needs-js scroll-mt-4 rounded-xl bg-spruce-soft px-4 py-4 sm:px-6">
      <h3 className="font-serif text-lg text-spruce-ink">Come back to this route later</h3>
      <p className="mt-1 max-w-xl text-sm leading-relaxed">
        {signedIn ? 'Add it to your Route.' : 'Save it with your email.'} You can mark each step done
        and see what comes next. On a shared computer, sign out when you finish.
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
