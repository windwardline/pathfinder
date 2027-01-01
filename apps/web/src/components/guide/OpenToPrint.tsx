'use client';

import { useEffect } from 'react';

/** Paper has nothing to tap, so every folded step opens before it prints and folds again after. */
export function OpenToPrint() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const open = () => {
      opened = [...document.querySelectorAll<HTMLDetailsElement>('.guide-step > details:not([open])')];
      for (const step of opened) step.open = true;
    };
    const close = () => {
      for (const step of opened) step.open = false;
      opened = [];
    };
    window.addEventListener('beforeprint', open);
    window.addEventListener('afterprint', close);
    return () => {
      window.removeEventListener('beforeprint', open);
      window.removeEventListener('afterprint', close);
    };
  }, []);
  return null;
}
