/**
 * When a change removes the control a person just used, the browser drops keyboard focus to the
 * top of the page. This puts it on the element with `id`, or on the page heading.
 */
export function keepFocus(id?: string) {
  // Two frames: React paints the change, then the browser notices the control is gone.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const target = (id && document.getElementById(id)) || document.querySelector('main h1');
      if (!(target instanceof HTMLElement)) return;
      if (target.tabIndex < 0) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    })
  );
}
