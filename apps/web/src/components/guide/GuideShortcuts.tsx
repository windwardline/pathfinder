/** Print and save, before the details, for a reader who has little time. */
export function GuideShortcuts() {
  const link = 'inline-block py-3 text-spruce underline underline-offset-2';
  return (
    <p className="needs-js guide-actions mt-1 flex gap-5 text-sm">
      <button type="button" onClick={() => window.print()} className={link}>
        Print this
      </button>
      <a href="#save-route" className={link}>
        Save it for later
      </a>
    </p>
  );
}
