'use client';

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';

export const primaryButton =
  'min-h-11 rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60';
export const quietButton =
  'min-h-11 rounded-lg border border-hairline bg-surface px-4 py-2.5 text-sm font-medium hover:bg-raised disabled:opacity-60';

type Values = Record<string, string[]>;
type FormState = {
  status: 'idle' | 'invalid' | 'answered';
  values?: Values;
  errors?: Partial<Record<string, string>>;
};

/** Sends a guide's form and takes the reader to the answer, or to the first question that needs one. */
export function useGuideForm<State extends FormState>(
  build: (previous: State, form: FormData) => Promise<State>,
  idle: Awaited<State>,
  order: readonly string[]
) {
  // `submit` carries the form when scripts are off. With scripts on, `send` does,
  // because an error inside a form action would replace the page and every answer.
  const [posted, submit] = useActionState<State, FormData>(build, idle);
  const [sent, setSent] = useState<State | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [fixed, setFixed] = useState<readonly string[]>([]);
  const [changed, setChanged] = useState(false);
  const [pending, startSending] = useTransition();
  const resultRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const state = sent ?? posted;

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setUnreachable(false);
    startSending(async () => {
      try {
        setSent(await build(state, form));
        setChanged(false);
        setFixed([]);
      } catch {
        setUnreachable(true);
      }
    });
  };

  /** Clears a question's message once it is answered, and keeps "None of these" alone. */
  const change = (event: FormEvent<HTMLFormElement>) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    setChanged(true);
    setFixed(names => [...names, field.name]);
    if (field.type !== 'checkbox' || !field.checked) return;
    for (const other of event.currentTarget.querySelectorAll<HTMLInputElement>(
      `input[type='checkbox'][name='${field.name}']`
    )) {
      if (other !== field && (field.value === 'none' || other.value === 'none')) other.checked = false;
    }
  };

  useEffect(() => {
    if (state.status === 'answered') {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: 'start' });
    }
    if (state.status === 'invalid') {
      const first = order.find(name => state.errors?.[name]);
      const field = formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`);
      field?.focus({ preventScroll: true });
      // From the heading, so the question and what is wrong with it are both on screen.
      field?.closest('fieldset')?.scrollIntoView({ block: 'start' });
    }
  }, [state, order]);

  return {
    state,
    submit,
    send,
    change,
    pending,
    resultRef,
    formRef,
    values: state.values ?? {},
    errors: Object.fromEntries(
      Object.entries(state.errors ?? {}).filter(([name]) => !fixed.includes(name))
    ) as Partial<Record<string, string>>,
    /** For a reader whose browser ran no script and so opened at the top. */
    answerBelow: state.status === 'invalid' ? (
      <p className="no-js-only text-sm font-medium text-brick">
        One or more answers are missing. Each is marked below.
      </p>
    ) : state.status === 'answered' && (
      <p>
        <a href="#guide-result" className="inline-block py-3 text-sm text-spruce underline underline-offset-2">
          Your answer is below
        </a>
      </p>
    ),
    /** Shown with the answer while the form above it says something else. */
    outOfDate: changed && state.status === 'answered' && (
      <p role="status" className="mt-3 rounded-lg bg-amber-soft px-4 py-3 text-sm leading-relaxed print:hidden">
        You changed an answer. Press “Show my route” above to update this.
      </p>
    ),
    problemSending: unreachable && (
      <p role="alert" className="mt-3 text-sm font-medium text-brick">
        Pathfinder could not be reached. Your answers are still here. Check your connection and try
        again.
      </p>
    ),
  };
}

export function Question({
  legend,
  name,
  problem,
  className,
  children,
}: {
  legend: string;
  /** The field this question fills, when it can have a problem of its own. */
  name?: string;
  problem?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={`scroll-mt-4 ${className ?? ''}`}>
      <legend className="guide-question mb-1.5 font-serif text-lg leading-snug">{legend}</legend>
      {name && <Problem name={name} text={problem} />}
      {children}
    </fieldset>
  );
}

export function Problem({ name, text }: { name: string; text?: string }) {
  return (
    text && (
      <p id={`${name}-error`} role="alert" className="mb-1.5 text-sm font-medium text-brick">
        {text}
      </p>
    )
  );
}

export function Choice({
  type = 'checkbox',
  name,
  value,
  label,
  hint,
  checked,
  invalid,
}: {
  type?: 'checkbox' | 'radio';
  name: string;
  value: string;
  label: string;
  hint?: string;
  checked: boolean;
  invalid: boolean;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-raised">
      <input
        type={type}
        name={name}
        value={value}
        defaultChecked={checked}
        aria-describedby={invalid ? `${name}-error` : undefined}
        className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-spruce"
      />
      <span className="text-sm leading-snug">
        {label}
        {hint && <span className="mt-0.5 block text-[13px] text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}
