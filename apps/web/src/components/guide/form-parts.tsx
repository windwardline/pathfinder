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
      } catch {
        setUnreachable(true);
      }
    });
  };

  useEffect(() => {
    if (state.status === 'answered') resultRef.current?.focus();
    if (state.status === 'invalid') {
      const first = order.find(name => state.errors?.[name]);
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }, [state, order]);

  return {
    state,
    submit,
    send,
    pending,
    resultRef,
    formRef,
    values: state.values ?? {},
    errors: state.errors ?? {},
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
  className,
  children,
}: {
  legend: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={className}>
      <legend className="guide-question mb-1.5 font-serif text-lg leading-snug">{legend}</legend>
      {children}
    </fieldset>
  );
}

export function Problem({ name, text }: { name: string; text?: string }) {
  return (
    text && (
      <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm font-medium text-brick">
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
